import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Download, FolderUp } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { TopAppBar } from './components/TopAppBar';
import { EmptyState } from './components/EmptyState';
import { LoadingState } from './components/LoadingState';
import { ErrorState } from './components/ErrorState';
import { VideoStage } from './components/VideoStage';
import { PlaybackControls } from './components/PlaybackControls';
import { PresetSelector } from './components/PresetSelector';
import { ManualAdjustDrawer } from './components/ManualAdjustDrawer';
import { ExportModal } from './components/ExportModal';
import { Toast } from './components/Toast';

function detectMediaType(file) {
  if (!file) return null;
  if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif|avif)$/i.test(file.name)) {
    return 'image';
  }
  if (file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/i.test(file.name)) {
    return 'video';
  }
  return null;
}

function MainShell() {
  const { showToast } = useApp();

  // UI state machine: 'empty' | 'loading' | 'error' | 'populated'
  const [status, setStatus] = useState('empty');
  const [mediaType, setMediaType] = useState('video');
  const [errorMessage, setErrorMessage] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [loadedImage, setLoadedImage] = useState(null);
  const [mediaMeta, setMediaMeta] = useState(null);
  const [pendingFileName, setPendingFileName] = useState('');

  // Video playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Export modal state
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const lastFileRef = useRef(null);
  const activeObjectUrlRef = useRef('');
  const loadRequestIdRef = useRef(0);
  const activeVideoRequestIdRef = useRef(0);
  const lastBackPressRef = useRef(0);

  const revokeCurrentUrl = useCallback(() => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = '';
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeCurrentUrl();
    };
  }, [revokeCurrentUrl]);

  const handleCloseMedia = useCallback(() => {
    if (isExporting) {
      showToast('يرجى إلغاء التصدير أولاً قبل العودة للرئيسية');
      return;
    }
    loadRequestIdRef.current += 1;
    activeVideoRequestIdRef.current = 0;
    if (videoRef.current) {
      videoRef.current.pause();
    }
    revokeCurrentUrl();
    setVideoUrl('');
    setLoadedImage(null);
    setMediaMeta(null);
    setPendingFileName('');
    setErrorMessage('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setIsExportOpen(false);
    setStatus('empty');
  }, [isExporting, revokeCurrentUrl, showToast]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let active = true;
    let listenerHandle = null;

    CapacitorApp.addListener('backButton', () => {
      if (isExportOpen) {
        if (isExporting) {
          showToast('يرجى إلغاء التصدير أولاً قبل الإغلاق');
        } else {
          setIsExportOpen(false);
        }
        return;
      }
      if (status !== 'empty') {
        handleCloseMedia();
        return;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapacitorApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        showToast('اضغط مرة أخرى للخروج من التطبيق');
      }
    }).then((handle) => {
      if (!active) {
        void handle.remove();
      } else {
        listenerHandle = handle;
      }
    });

    return () => {
      active = false;
      void listenerHandle?.remove();
    };
  }, [handleCloseMedia, isExportOpen, isExporting, showToast, status]);

  const loadMediaFile = useCallback(
    (file) => {
      if (!file) return;
      const requestId = ++loadRequestIdRef.current;
      lastFileRef.current = file;
      setPendingFileName(file.name);
      setErrorMessage('');
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setIsExportOpen(false);

      if (videoRef.current) {
        videoRef.current.pause();
      }

      const detectedType = detectMediaType(file);
      if (!detectedType || file.size === 0) {
        activeVideoRequestIdRef.current = 0;
        revokeCurrentUrl();
        setVideoUrl('');
        setLoadedImage(null);
        setMediaMeta(null);
        setStatus('error');
        setErrorMessage(
          file.size === 0
            ? 'الملف المختار فارغ ولا يحتوي على بيانات صالحة.'
            : 'هذا الملف غير مدعوم. يرجى اختيار فيديو (MP4/MOV/WebM) أو صورة (JPG/PNG/WebP).'
        );
        return;
      }

      revokeCurrentUrl();
      const nextUrl = URL.createObjectURL(file);
      activeObjectUrlRef.current = nextUrl;
      setMediaType(detectedType);
      setStatus('loading');

      if (detectedType === 'image') {
        activeVideoRequestIdRef.current = 0;
        setVideoUrl('');
        setLoadedImage(null);
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (loadRequestIdRef.current !== requestId) return;
          if (!img.naturalWidth || !img.naturalHeight) {
            setStatus('error');
            setErrorMessage('تعذّر قراءة أبعاد الصورة. قد يكون الملف تالفاً.');
            return;
          }
          setLoadedImage(img);
          setMediaMeta({
            name: file.name,
            size: file.size,
            type: file.type,
            width: img.naturalWidth,
            height: img.naturalHeight,
            duration: 0,
          });
          setStatus('populated');
          showToast('تم تحميل الصورة وجاهزة للمعاينة الفورية');
        };
        img.onerror = () => {
          if (loadRequestIdRef.current !== requestId) return;
          setLoadedImage(null);
          setStatus('error');
          setErrorMessage('تعذّر فتح الصورة. يرجى التحقق من سلامة الملف أو اختيار صورة أخرى.');
        };
        img.src = nextUrl;
        return;
      }

      // Video path
      activeVideoRequestIdRef.current = requestId;
      setLoadedImage(null);
      setMediaMeta({
        name: file.name,
        size: file.size,
        type: file.type,
        width: 0,
        height: 0,
        duration: 0,
      });
      setVideoUrl(nextUrl);
    },
    [revokeCurrentUrl, showToast]
  );

  const openFilePicker = useCallback((acceptFilter = 'video/*,image/*') => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = acceptFilter;
    fileInputRef.current.click();
  }, []);

  const handlePickMedia = useCallback(() => openFilePicker('video/*,image/*'), [openFilePicker]);
  const handlePickVideoOnly = useCallback(() => openFilePicker('video/*'), [openFilePicker]);
  const handlePickImageOnly = useCallback(() => openFilePicker('image/*'), [openFilePicker]);

  const handleFileChange = useCallback(
    (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      event.target.accept = 'video/*,image/*';
      if (file) {
        loadMediaFile(file);
      }
    },
    [loadMediaFile]
  );

  const handleRetry = useCallback(() => {
    if (lastFileRef.current) {
      loadMediaFile(lastFileRef.current);
    } else {
      handlePickMedia();
    }
  }, [handlePickMedia, loadMediaFile]);

  const handleVideoLoadedData = useCallback(() => {
    const video = videoRef.current;
    if (
      !video ||
      mediaType !== 'video' ||
      activeVideoRequestIdRef.current !== loadRequestIdRef.current
    ) {
      return;
    }

    if (!video.videoWidth || !video.videoHeight) {
      setStatus('error');
      setErrorMessage('تعذّر قراءة أبعاد الفيديو. قد يكون الملف تالفاً أو بدون مسار مرئي.');
      return;
    }

    const nextDuration = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(nextDuration);
    setCurrentTime(video.currentTime || 0);
    setMediaMeta((prev) => ({
      ...(prev || {}),
      width: video.videoWidth,
      height: video.videoHeight,
      duration: nextDuration,
    }));
    setStatus('populated');
    showToast('تم تحميل الفيديو وجاهز للمعاينة الفورية');
  }, [mediaType, showToast]);

  const handleVideoError = useCallback(() => {
    if (
      mediaType !== 'video' ||
      !activeObjectUrlRef.current ||
      activeVideoRequestIdRef.current !== loadRequestIdRef.current
    ) {
      return;
    }
    setIsPlaying(false);
    setStatus('error');
    setErrorMessage(
      'تعذّر فك ترميز الفيديو. يرجى التحقق من سلامة الملف أو تجربة ملف آخر.'
    );
  }, [mediaType]);

  const handleTogglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || status !== 'populated' || mediaType !== 'video') return;

    if (video.paused || video.ended) {
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [mediaType, status]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  }, []);

  const handleSeek = useCallback((time) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = time;
    setCurrentTime(time);
  }, []);

  const handleOpenExport = useCallback(() => {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
    setIsExportOpen(true);
  }, []);

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--hm-bg)] text-[var(--hm-text)]">
      <TopAppBar hasMedia={status !== 'empty'} onCloseMedia={handleCloseMedia} />
      <Toast />

      {/* Unified native media file input (Video + Image) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Hidden offscreen video decoder element (kept rendered for WebView frame decoding) */}
      <video
        ref={videoRef}
        src={videoUrl || undefined}
        playsInline
        muted={isMuted}
        preload="auto"
        onLoadedData={handleVideoLoadedData}
        onTimeUpdate={() => {
          if (videoRef.current && mediaType === 'video') {
            setCurrentTime(videoRef.current.currentTime);
          }
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={handleVideoError}
        className="pointer-events-none fixed h-px w-px opacity-0"
        aria-hidden="true"
      />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
        {status === 'empty' && (
          <EmptyState
            onPickMedia={handlePickMedia}
            onPickVideoOnly={handlePickVideoOnly}
            onPickImageOnly={handlePickImageOnly}
          />
        )}

        {status === 'loading' && (
          <LoadingState fileName={pendingFileName} mediaType={mediaType} />
        )}

        {status === 'error' && (
          <ErrorState
            message={errorMessage}
            onRetry={lastFileRef.current ? handleRetry : null}
            onPickAnother={handlePickMedia}
          />
        )}

        {status === 'populated' && (
          <div className="flex flex-1 flex-col gap-3 px-3 pt-3 pb-24">
            <VideoStage
              mediaType={mediaType}
              videoRef={videoRef}
              imageElement={loadedImage}
              mediaMeta={mediaMeta}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
            />

            {mediaType === 'video' && (
              <PlaybackControls
                isPlaying={isPlaying}
                isMuted={isMuted}
                currentTime={currentTime}
                duration={duration}
                onTogglePlay={handleTogglePlay}
                onToggleMute={handleToggleMute}
                onSeek={handleSeek}
              />
            )}

            <PresetSelector />

            <ManualAdjustDrawer />
          </div>
        )}
      </main>

      {status === 'populated' && (
        <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--hm-border)] bg-[var(--hm-bg)]/95 px-3 pt-2.5 backdrop-blur-md safe-bottom-pad">
          <div className="mx-auto flex max-w-md items-center gap-2">
            <button
              type="button"
              onClick={handlePickMedia}
              aria-label="اختيار ملف آخر"
              className="flex min-h-[52px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-[var(--hm-border)] bg-[var(--hm-surface)] px-3.5 py-3 text-xs font-bold text-[var(--hm-text)] transition active:scale-[0.98] hover:border-amber-500/50"
            >
              <FolderUp className="h-4 w-4 text-amber-500" />
              <span>ملف آخر</span>
            </button>
            <button
              type="button"
              onClick={handleOpenExport}
              className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-5 py-3 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98] hover:from-amber-400 hover:to-amber-500"
            >
              <Download className="h-5 w-5 shrink-0" />
              <span>تصدير بجودة عالية</span>
            </button>
          </div>
        </footer>
      )}

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        mediaType={mediaType}
        mediaMeta={mediaMeta}
        videoUrl={videoUrl}
        imageElement={loadedImage}
        onExportingChange={setIsExporting}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
