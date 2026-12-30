import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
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

function MainShell() {
  const { showToast } = useApp();

  // UI state machine: 'empty' | 'loading' | 'error' | 'populated'
  const [status, setStatus] = useState('empty');
  const [errorMessage, setErrorMessage] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoMeta, setVideoMeta] = useState(null);
  const [pendingFileName, setPendingFileName] = useState('');

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Export modal state
  const [isExportOpen, setIsExportOpen] = useState(false);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const lastFileRef = useRef(null);
  const activeObjectUrlRef = useRef('');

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

  const loadVideoFile = useCallback(
    (file) => {
      if (!file) return;
      lastFileRef.current = file;
      setPendingFileName(file.name);
      setErrorMessage('');
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setIsExportOpen(false);

      const isLikelyVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/i.test(file.name);

      if (!isLikelyVideo || file.size === 0) {
        revokeCurrentUrl();
        setVideoUrl('');
        setVideoMeta(null);
        setStatus('error');
        setErrorMessage(
          file.size === 0
            ? 'الملف المختار فارغ ولا يحتوي على بيانات فيديو.'
            : 'هذا الملف ليس فيديو مدعوماً. يرجى اختيار ملف بصيغة MP4 أو MOV أو WebM.'
        );
        return;
      }

      revokeCurrentUrl();
      const nextUrl = URL.createObjectURL(file);
      activeObjectUrlRef.current = nextUrl;
      setStatus('loading');
      setVideoMeta({
        name: file.name,
        size: file.size,
        type: file.type,
        width: 0,
        height: 0,
        duration: 0,
      });
      setVideoUrl(nextUrl);
    },
    [revokeCurrentUrl]
  );

  const handlePickVideo = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) {
        loadVideoFile(file);
      }
    },
    [loadVideoFile]
  );

  const handleRetry = useCallback(() => {
    if (lastFileRef.current) {
      loadVideoFile(lastFileRef.current);
    } else {
      handlePickVideo();
    }
  }, [handlePickVideo, loadVideoFile]);

  const handleVideoLoadedData = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!video.videoWidth || !video.videoHeight) {
      setStatus('error');
      setErrorMessage('تعذّر قراءة أبعاد الفيديو. قد يكون الملف تالفاً أو بدون مسار مرئي.');
      return;
    }

    const nextDuration = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(nextDuration);
    setCurrentTime(video.currentTime || 0);
    setVideoMeta((prev) => ({
      ...(prev || {}),
      width: video.videoWidth,
      height: video.videoHeight,
      duration: nextDuration,
    }));
    setStatus('populated');
    showToast('تم تحميل الفيديو وجاهز للمعاينة الفورية');
  }, [showToast]);

  const handleVideoError = useCallback(() => {
    if (!activeObjectUrlRef.current) return;
    setIsPlaying(false);
    setStatus('error');
    setErrorMessage(
      'تعذّر فك ترميز الفيديو. يرجى التحقق من سلامة الملف أو تجربة فيديو آخر.'
    );
  }, []);

  const handleTogglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || status !== 'populated') return;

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
  }, [status]);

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

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--hm-bg)] text-[var(--hm-text)]">
      <TopAppBar hasVideo={status === 'populated'} onPickVideo={handlePickVideo} />
      <Toast />

      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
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
          if (videoRef.current) {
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
        {status === 'empty' && <EmptyState onPickVideo={handlePickVideo} />}

        {status === 'loading' && <LoadingState fileName={pendingFileName} />}

        {status === 'error' && (
          <ErrorState
            message={errorMessage}
            onRetry={lastFileRef.current ? handleRetry : null}
            onPickAnother={handlePickVideo}
          />
        )}

        {status === 'populated' && (
          <div className="flex flex-1 flex-col gap-3 px-3 pt-3 pb-24">
            <VideoStage
              videoRef={videoRef}
              videoMeta={videoMeta}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
            />

            <PlaybackControls
              isPlaying={isPlaying}
              isMuted={isMuted}
              currentTime={currentTime}
              duration={duration}
              onTogglePlay={handleTogglePlay}
              onToggleMute={handleToggleMute}
              onSeek={handleSeek}
            />

            <PresetSelector />

            <ManualAdjustDrawer />
          </div>
        )}
      </main>

      {status === 'populated' && (
        <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--hm-border)] bg-[var(--hm-bg)]/95 px-3 pt-2.5 backdrop-blur-md safe-bottom-pad">
          <div className="mx-auto max-w-md">
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 px-5 py-3 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98] hover:from-amber-400 hover:to-amber-500"
            >
              <Download className="h-5 w-5 shrink-0" />
              <span>تصدير الفيديو بجودة عالية</span>
            </button>
          </div>
        </footer>
      )}

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        videoMeta={videoMeta}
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
