import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { WebGLProcessor } from './webglProcessor';
import { saveExportedMedia } from '../utils/nativeMedia';

export const VIDEO_EXPORT_RESOLUTIONS = [
  {
    id: 'original',
    label: 'الأصلية (Original)',
    subtitle: '15 Mbps',
    bitrate: 15_000_000,
  },
  {
    id: '1080p',
    label: '1080p Full HD',
    subtitle: '18 Mbps',
    bitrate: 18_000_000,
  },
  {
    id: '4k',
    label: '4K Ultra HD (2160p)',
    subtitle: '25 Mbps',
    bitrate: 25_000_000,
  },
];

const H264_CODEC_CANDIDATES = ['avc1.640028', 'avc1.4d002a', 'avc1.42001f'];
const TARGET_FPS = 30;

function makeEven(value) {
  return Math.max(2, Math.floor(value / 2) * 2);
}

export function computeVideoExportDimensions(
  naturalWidth,
  naturalHeight,
  resolutionId = 'original',
  maxTextureSize = 4096
) {
  const safeW = Math.max(2, Math.round(naturalWidth || 720));
  const safeH = Math.max(2, Math.round(naturalHeight || 1280));
  const maxEdge = Math.min(3840, Math.max(1080, maxTextureSize || 3840));
  const isPortrait = safeH >= safeW;

  let targetW = safeW;
  let targetH = safeH;

  if (resolutionId === '1080p') {
    const scale = isPortrait ? 1080 / safeW : 1080 / safeH;
    targetW = Math.round(safeW * scale);
    targetH = Math.round(safeH * scale);
  } else if (resolutionId === '4k') {
    const scale = isPortrait ? 2160 / safeW : 2160 / safeH;
    targetW = Math.round(safeW * scale);
    targetH = Math.round(safeH * scale);
  }

  const longEdge = Math.max(targetW, targetH);
  if (longEdge > maxEdge) {
    const ratio = maxEdge / longEdge;
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  return {
    width: makeEven(targetW),
    height: makeEven(targetH),
  };
}

function buildVideoFileName(originalName, presetId, resolutionId, ext) {
  const baseName =
    (originalName || 'video')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 28) || 'video';
  return `HM4KPro_${baseName}_${presetId}_${resolutionId}.${ext}`;
}

function createAbortError() {
  const err = new Error('تم إلغاء التصدير');
  err.name = 'AbortError';
  return err;
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

function loadOffscreenVideo(videoUrl, signal) {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    const cleanupListeners = () => {
      video.onloadeddata = null;
      video.onerror = null;
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      cleanupListeners();
      video.pause();
      video.removeAttribute('src');
      video.load();
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    video.onloadeddata = () => {
      cleanupListeners();
      resolve(video);
    };

    video.onerror = () => {
      cleanupListeners();
      reject(new Error('تعذّر تجهيز الفيديو للمعالجة المحلية'));
    };

    video.src = videoUrl;
    video.load();
  });
}

function seekVideoTo(video, timeSec, signal) {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal);

    if (Math.abs(video.currentTime - timeSec) < 0.002 && video.readyState >= 2) {
      resolve();
      return;
    }

    const onSeeked = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error('تعذّر الانتقال إلى إطار الفيديو أثناء التصدير'));
    };

    const onAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };

    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });

    video.currentTime = Math.max(0, Math.min(timeSec, Math.max(0, (video.duration || 0) - 0.001)));
  });
}

async function selectSupportedVideoConfig(width, height, bitrate, fps) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const codecs =
    Math.max(width, height) > 1920
      ? ['avc1.640033', ...H264_CODEC_CANDIDATES]
      : H264_CODEC_CANDIDATES;

  for (const hw of ['prefer-hardware', undefined]) {
    for (const codec of codecs) {
      const config = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        ...(hw ? { hardwareAcceleration: hw } : {}),
      };
      try {
        const support = await VideoEncoder.isConfigSupported(config);
        if (support?.supported) {
          return support.config || config;
        }
      } catch {
        // Try next H.264 profile/level.
      }
    }
  }

  return null;
}

async function tryDecodeSourceAudio(videoUrl, signal) {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  let audioCtx = null;
  try {
    throwIfAborted(signal);
    const response = await fetch(videoUrl, { signal });
    const arrayBuffer = await response.arrayBuffer();
    throwIfAborted(signal);

    audioCtx = new AudioCtx();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    if (!audioBuffer || audioBuffer.numberOfChannels <= 0 || audioBuffer.length <= 0) {
      return null;
    }

    const numberOfChannels = Math.min(2, audioBuffer.numberOfChannels);
    const sampleRate = audioBuffer.sampleRate;
    const config = {
      codec: 'mp4a.40.2',
      numberOfChannels,
      sampleRate,
      bitrate: 128_000,
    };

    const support = await AudioEncoder.isConfigSupported(config);
    if (!support?.supported) {
      return null;
    }

    return { audioBuffer, config: support.config || config, numberOfChannels, sampleRate };
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return null;
  } finally {
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
  }
}

async function encodeDecodedAudio({ decodedAudio, muxer, signal }) {
  const { audioBuffer, config, numberOfChannels, sampleRate } = decodedAudio;
  let audioError = null;

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      audioError = err;
    },
  });

  try {
    audioEncoder.configure(config);
    const chunkFrames = 4096;
    const totalSamples = audioBuffer.length;

    for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
      throwIfAborted(signal);
      if (audioError) throw audioError;

      const framesInChunk = Math.min(chunkFrames, totalSamples - offset);
      const planar = new Float32Array(framesInChunk * numberOfChannels);
      for (let ch = 0; ch < numberOfChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        planar.set(channelData.subarray(offset, offset + framesInChunk), ch * framesInChunk);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: framesInChunk,
        numberOfChannels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });

      try {
        audioEncoder.encode(audioData);
      } finally {
        audioData.close();
      }
    }

    await audioEncoder.flush();
  } finally {
    if (audioEncoder.state !== 'closed') {
      audioEncoder.close();
    }
  }
}

async function exportWithWebCodecs({
  videoUrl,
  width,
  height,
  bitrate,
  videoConfig,
  adjustments,
  onProgress,
  signal,
}) {
  const offscreenCanvas = document.createElement('canvas');
  offscreenCanvas.width = width;
  offscreenCanvas.height = height;

  let processor = null;
  let offscreenVideo = null;
  let videoEncoder = null;

  try {
    onProgress?.({
      progress: 2,
      etaSeconds: null,
      engine: 'webcodecs',
      stage: 'preparing',
    });

    offscreenVideo = await loadOffscreenVideo(videoUrl, signal);
    const duration = Number.isFinite(offscreenVideo.duration) && offscreenVideo.duration > 0
      ? offscreenVideo.duration
      : 1;

    const decodedAudio = await tryDecodeSourceAudio(videoUrl, signal);
    throwIfAborted(signal);

    processor = new WebGLProcessor(offscreenCanvas, { preserveDrawingBuffer: false });

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      fastStart: 'in-memory',
      video: {
        codec: 'avc',
        width,
        height,
      },
      ...(decodedAudio
        ? {
            audio: {
              codec: 'aac',
              numberOfChannels: decodedAudio.numberOfChannels,
              sampleRate: decodedAudio.sampleRate,
            },
          }
        : {}),
    });

    let encoderError = null;
    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err;
      },
    });

    videoEncoder.configure({ ...videoConfig, width, height, bitrate, framerate: TARGET_FPS });

    const totalFrames = Math.max(1, Math.ceil(duration * TARGET_FPS));
    const frameDurationUs = 1_000_000 / TARGET_FPS;
    const startTimeMs = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      throwIfAborted(signal);
      if (encoderError) throw encoderError;

      const timeSec = Math.min(duration, i / TARGET_FPS);
      await seekVideoTo(offscreenVideo, timeSec, signal);
      throwIfAborted(signal);

      processor.renderVideo(offscreenVideo, {
        ...adjustments,
        split: 0,
      });

      const frame = new VideoFrame(offscreenCanvas, {
        timestamp: Math.round(i * frameDurationUs),
        duration: Math.round(frameDurationUs),
      });

      try {
        videoEncoder.encode(frame, { keyFrame: i % (TARGET_FPS * 2) === 0 });
      } finally {
        frame.close();
      }

      if (videoEncoder.encodeQueueSize > 8) {
        await videoEncoder.flush();
      }

      const elapsedSec = (performance.now() - startTimeMs) / 1000;
      const doneFraction = (i + 1) / totalFrames;
      const etaSeconds =
        doneFraction > 0.03 ? Math.max(0, (elapsedSec / doneFraction) * (1 - doneFraction)) : null;

      onProgress?.({
        progress: Math.min(92, Math.round(4 + doneFraction * 88)),
        etaSeconds,
        engine: 'webcodecs',
        stage: 'encoding',
      });
    }

    throwIfAborted(signal);
    await videoEncoder.flush();

    if (decodedAudio) {
      onProgress?.({
        progress: 94,
        etaSeconds: 1,
        engine: 'webcodecs',
        stage: 'audio',
      });
      await encodeDecodedAudio({ decodedAudio, muxer, signal });
    }

    throwIfAborted(signal);
    onProgress?.({
      progress: 98,
      etaSeconds: 0,
      engine: 'webcodecs',
      stage: 'finalizing',
    });

    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return { blob, mimeType: 'video/mp4', ext: 'mp4', engine: 'webcodecs' };
  } finally {
    if (videoEncoder && videoEncoder.state !== 'closed') {
      try {
        videoEncoder.close();
      } catch {
        // Ignore close errors during abort.
      }
    }
    if (processor) {
      processor.dispose();
    }
    if (offscreenVideo) {
      offscreenVideo.pause();
      offscreenVideo.removeAttribute('src');
      offscreenVideo.load();
    }
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
  }
}

async function exportWithMediaRecorder({
  videoUrl,
  width,
  height,
  bitrate,
  adjustments,
  onProgress,
  signal,
}) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('هذا المتصفح لا يدعم تصدير الفيديو محلياً');
  }

  const offscreenCanvas = document.createElement('canvas');
  offscreenCanvas.width = width;
  offscreenCanvas.height = height;

  let processor = null;
  let offscreenVideo = null;
  let audioCtx = null;
  let frameId = null;

  try {
    offscreenVideo = await loadOffscreenVideo(videoUrl, signal);
    const duration = Number.isFinite(offscreenVideo.duration) && offscreenVideo.duration > 0
      ? offscreenVideo.duration
      : 1;

    processor = new WebGLProcessor(offscreenCanvas, { preserveDrawingBuffer: false });

    const canvasStream = offscreenCanvas.captureStream(TARGET_FPS);
    const combinedTracks = [...canvasStream.getVideoTracks()];

    // Route original video audio into the recorded stream when possible
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      try {
        audioCtx = new AudioCtx();
        const sourceNode = audioCtx.createMediaElementSource(offscreenVideo);
        const destNode = audioCtx.createMediaStreamDestination();
        sourceNode.connect(destNode);
        destNode.stream.getAudioTracks().forEach((track) => combinedTracks.push(track));
        offscreenVideo.muted = false;
      } catch {
        offscreenVideo.muted = true;
      }
    }

    const combinedStream = new MediaStream(combinedTracks);
    const mimeCandidates = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const chosenMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const ext = chosenMime.startsWith('video/mp4') ? 'mp4' : 'webm';

    const recorder = new MediaRecorder(combinedStream, {
      mimeType: chosenMime,
      videoBitsPerSecond: bitrate,
    });

    const chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    const startTimeMs = performance.now();

    const recordingPromise = new Promise((resolve, reject) => {
      const onAbort = () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        reject(createAbortError());
      };

      signal?.addEventListener('abort', onAbort, { once: true });

      recorder.onerror = () => {
        signal?.removeEventListener('abort', onAbort);
        reject(new Error('فشل تسجيل الفيديو عبر المسار البديل'));
      };

      recorder.onstop = () => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) {
          reject(createAbortError());
          return;
        }
        resolve(new Blob(chunks, { type: chosenMime }));
      };
    });

    const renderLoop = () => {
      if (signal?.aborted || !offscreenVideo || offscreenVideo.ended) return;
      processor.renderVideo(offscreenVideo, { ...adjustments, split: 0 });
      const frac = Math.min(1, (offscreenVideo.currentTime || 0) / duration);
      const elapsed = (performance.now() - startTimeMs) / 1000;
      const etaSeconds = frac > 0.03 ? Math.max(0, (elapsed / frac) * (1 - frac)) : duration;
      onProgress?.({
        progress: Math.min(96, Math.round(4 + frac * 92)),
        etaSeconds,
        engine: 'mediarecorder',
        stage: 'encoding',
      });
      frameId = window.requestAnimationFrame(renderLoop);
    };

    // Prevent unhandled rejection if abort fires before recordingPromise is awaited
    recordingPromise.catch(() => {});

    offscreenVideo.currentTime = 0;
    recorder.start(250);
    await offscreenVideo.play();
    frameId = window.requestAnimationFrame(renderLoop);

    await new Promise((resolve) => {
      offscreenVideo.onended = resolve;
      signal?.addEventListener('abort', resolve, { once: true });
    });

    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await recordingPromise;
    return { blob, mimeType: chosenMime, ext, engine: 'mediarecorder' };
  } finally {
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
    }
    if (processor) {
      processor.dispose();
    }
    if (offscreenVideo) {
      offscreenVideo.pause();
      offscreenVideo.removeAttribute('src');
      offscreenVideo.load();
    }
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
  }
}

export async function exportEnhancedVideo({
  videoUrl,
  mediaMeta,
  adjustments,
  resolutionId = '1080p',
  presetId = 'capcut-4k-glow',
  onProgress,
  signal,
}) {
  if (!videoUrl) {
    throw new Error('لا يوجد فيديو محمّل للتصدير');
  }

  const resOption =
    VIDEO_EXPORT_RESOLUTIONS.find((r) => r.id === resolutionId) || VIDEO_EXPORT_RESOLUTIONS[0];

  const { width, height } = computeVideoExportDimensions(
    mediaMeta?.width,
    mediaMeta?.height,
    resOption.id
  );

  const webCodecsConfig = await selectSupportedVideoConfig(
    width,
    height,
    resOption.bitrate,
    TARGET_FPS
  );

  const encoded = webCodecsConfig
    ? await exportWithWebCodecs({
        videoUrl,
        width,
        height,
        bitrate: resOption.bitrate,
        videoConfig: webCodecsConfig,
        adjustments,
        onProgress,
        signal,
      })
    : await exportWithMediaRecorder({
        videoUrl,
        width,
        height,
        bitrate: resOption.bitrate,
        adjustments,
        onProgress,
        signal,
      });

  throwIfAborted(signal);

  const fileName = buildVideoFileName(mediaMeta?.name, presetId, resOption.id, encoded.ext);
  onProgress?.({
    progress: 99,
    etaSeconds: 0,
    engine: encoded.engine,
    stage: 'saving',
  });

  const saveResult = await saveExportedMedia({
    blob: encoded.blob,
    fileName,
    mimeType: encoded.mimeType,
  });

  onProgress?.({
    progress: 100,
    etaSeconds: 0,
    engine: encoded.engine,
    stage: 'done',
  });

  return {
    blob: encoded.blob,
    fileName,
    width,
    height,
    mimeType: encoded.mimeType,
    size: encoded.blob.size,
    engine: encoded.engine,
    ...saveResult,
  };
}
