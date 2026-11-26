import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  Maximize2,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LocalMediaItem } from '../types/media';
import { formatDuration } from '../utils/formatters';

interface MediaPlayerModalProps {
  item: LocalMediaItem | null;
  playlist: LocalMediaItem[];
  onSelectTrack: (item: LocalMediaItem) => void;
  onClose: () => void;
  onPlayed?: (id: string) => void;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const MediaPlayerModal: React.FC<MediaPlayerModalProps> = ({
  item,
  playlist,
  onSelectTrack,
  onClose,
  onPlayed,
}) => {
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);

  const objectUrl = useMemo(() => {
    if (!item?.blob) return item?.sourceUrl || null;
    return URL.createObjectURL(item.blob);
  }, [item]);

  useEffect(() => {
    return () => {
      if (objectUrl && objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  useEffect(() => {
    return () => {
      if (subtitleUrl) URL.revokeObjectURL(subtitleUrl);
    };
  }, [subtitleUrl]);

  useEffect(() => {
    if (!item) return;
    onPlayed?.(item.id);

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.title,
        artist: item.platformName,
        album: 'FlashDown Offline Library',
      });
    }
  }, [item, onPlayed]);

  if (!item || !objectUrl) return null;

  const currentIndex = playlist.findIndex((x) => x.id === item.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < playlist.length - 1;

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
    } else {
      el.pause();
    }
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(playbackRate) + 1) % SPEEDS.length];
    setPlaybackRate(next);
    if (mediaRef.current) {
      mediaRef.current.playbackRate = next;
    }
  };

  const togglePiP = async () => {
    const el = mediaRef.current;
    if (!el || item.kind === 'audio') return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await el.requestPictureInPicture();
      }
    } catch {
      // PiP not supported on this browser
    }
  };

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
      }
    } catch {
      // Fullscreen denied
    }
  };

  const handleSubtitleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (subtitleUrl) URL.revokeObjectURL(subtitleUrl);
    setSubtitleUrl(URL.createObjectURL(file));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Playing ${item.title}`}
    >
      <div
        ref={containerRef}
        className="w-full h-full sm:h-auto sm:max-w-3xl sm:rounded-3xl bg-[#121212] border-0 sm:border border-[#292929] flex flex-col overflow-hidden"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#292929] bg-[#181818]">
          <div className="min-w-0 pr-3">
            <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
            <p className="text-xs text-[#999999]">
              {item.platformName} · {item.format} · {item.quality}
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#999999] hover:text-white"
            aria-label="Close player"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video / Audio Stage */}
        <div className="relative flex-1 bg-black flex items-center justify-center min-h-[240px] max-h-[60vh]">
          {item.kind === 'audio' ? (
            <div className="flex flex-col items-center justify-center p-8 space-y-4 text-center">
              <div className="w-36 h-36 rounded-2xl overflow-hidden border border-[#292929] bg-[#191919] flex items-center justify-center shadow-xl">
                {item.thumbnailUrl ? (
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Music className="w-12 h-12 text-[#FFD21F]" />
                )}
              </div>
              <p className="text-xs text-[#999999]">Background audio playback ready</p>
            </div>
          ) : null}

          <video
            ref={mediaRef}
            src={objectUrl}
            autoPlay
            playsInline
            onClick={togglePlay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={() => setCurrentTime(mediaRef.current?.currentTime || 0)}
            onLoadedMetadata={() => setDuration(mediaRef.current?.duration || item.durationSec || 0)}
            onEnded={() => {
              if (hasNext) onSelectTrack(playlist[currentIndex + 1]);
            }}
            className={item.kind === 'audio' ? 'hidden' : 'w-full h-full max-h-[60vh] object-contain cursor-pointer'}
          >
            {subtitleUrl && (
              <track kind="subtitles" src={subtitleUrl} srcLang="en" label="Custom Subtitles" default />
            )}
          </video>
        </div>

        {/* Controls */}
        <div className="p-4 sm:p-5 bg-[#181818] border-t border-[#292929] space-y-4 pb-safe">
          {/* Seek Bar */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                if (mediaRef.current) mediaRef.current.currentTime = t;
              }}
              className="w-full accent-[#FFD21F] h-1.5 cursor-pointer"
              aria-label="Seek timeline"
            />
            <div className="flex justify-between text-[11px] font-mono-nums text-[#999999]">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Primary Transport & Secondary Controls */}
          <div className="flex items-center justify-between gap-2">
            {/* Volume */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (mediaRef.current) mediaRef.current.muted = next;
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white"
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setIsMuted(v === 0);
                  if (mediaRef.current) {
                    mediaRef.current.volume = v;
                    mediaRef.current.muted = v === 0;
                  }
                }}
                className="hidden sm:block w-20 accent-[#FFD21F] cursor-pointer"
                aria-label="Volume"
              />
            </div>

            {/* Prev / Play / Next */}
            <div className="flex items-center gap-2">
              <button
                disabled={!hasPrev}
                onClick={() => hasPrev && onSelectTrack(playlist[currentIndex - 1])}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white disabled:opacity-30"
                aria-label="Previous media"
              >
                <SkipBack className="w-5 h-5" />
              </button>
              <button
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-[#FFD21F] text-[#121212] flex items-center justify-center hover:brightness-95 active:scale-95 transition"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
              <button
                disabled={!hasNext}
                onClick={() => hasNext && onSelectTrack(playlist[currentIndex + 1])}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white disabled:opacity-30"
                aria-label="Next media"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>

            {/* Speed, Subtitles, PiP, Fullscreen */}
            <div className="flex items-center gap-1">
              <button
                onClick={cycleSpeed}
                className="min-h-[44px] px-2.5 rounded-xl text-xs font-mono-nums font-semibold text-[#FFD21F] hover:bg-[#292929]"
                aria-label="Playback speed"
              >
                {playbackRate}x
              </button>
              <input
                ref={subtitleInputRef}
                type="file"
                accept=".vtt"
                onChange={handleSubtitleUpload}
                className="hidden"
              />
              <button
                onClick={() => subtitleInputRef.current?.click()}
                className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white"
                aria-label="Load WebVTT subtitles"
                title="Load .vtt subtitles"
              >
                <Captions className="w-4 h-4" />
              </button>
              {item.kind === 'video' && (
                <>
                  <button
                    onClick={() => void togglePiP()}
                    className="hidden sm:flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white"
                    aria-label="Picture in Picture"
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => void toggleFullscreen()}
                    className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white"
                    aria-label="Fullscreen"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
