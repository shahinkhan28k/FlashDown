import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Music,
  Play,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { MediaFormat, ProviderInspectResult } from '../types/media';
import { formatBytes, formatDuration } from '../utils/formatters';
import { PlatformIcon } from './PlatformIcon';

interface FormatBottomSheetProps {
  result: ProviderInspectResult | null;
  onClose: () => void;
  onStartDownload: (
    format: MediaFormat,
    forceDuplicate?: boolean
  ) => { started: boolean; reason?: 'duplicate' | 'wifi_only' };
  onOpenStatusSaver?: () => void;
}

export const FormatBottomSheet: React.FC<FormatBottomSheetProps> = ({
  result,
  onClose,
  onStartDownload,
  onOpenStatusSaver,
}) => {
  const [selectedFormatId, setSelectedFormatId] = useState<string>('');
  const [showEmbedPlayer, setShowEmbedPlayer] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  useEffect(() => {
    if (result?.formats?.length) {
      setSelectedFormatId(result.formats[0].id);
    } else {
      setSelectedFormatId('');
    }
    setShowEmbedPlayer(false);
    setDuplicateWarning(false);
  }, [result]);

  if (!result) return null;

  const { metadata, formats, permission } = result;
  const videoFormats = formats.filter((f) => f.kind === 'video');
  const audioFormats = formats.filter((f) => f.kind === 'audio');
  const selectedFormat = formats.find((f) => f.id === selectedFormatId) || formats[0];

  const handleDownloadClick = (force = false) => {
    if (!selectedFormat) return;
    const outcome = onStartDownload(selectedFormat, force);
    if (outcome.reason === 'duplicate') {
      setDuplicateWarning(true);
      return;
    }
    if (outcome.started) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Media format and permission details"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181818] border-t sm:border border-stone-200 dark:border-[#292929] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Grab Handle */}
        <div className="w-10 h-1.5 bg-stone-300 dark:bg-[#333333] rounded-full mx-auto mt-3 mb-1 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-stone-200 dark:border-[#292929]">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlatformIcon platform={result.platform} className="w-7 h-7 shrink-0" />
            <span className="text-sm font-semibold truncate">{result.platformName}</span>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 dark:text-[#999999] hover:text-stone-900 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Media Preview Card */}
          {metadata && (
            <div className="flex gap-3.5 items-start">
              <div className="relative w-28 aspect-video rounded-xl overflow-hidden bg-stone-200 dark:bg-[#191919] border border-stone-200 dark:border-[#292929] shrink-0 flex items-center justify-center">
                {metadata.thumbnailUrl ? (
                  <img
                    src={metadata.thumbnailUrl}
                    alt={metadata.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PlatformIcon platform={metadata.platform} className="w-9 h-9" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm font-semibold leading-snug line-clamp-2 text-stone-900 dark:text-white">
                  {metadata.title}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-[#999999]">
                  {metadata.author && <span className="truncate max-w-[160px]">{metadata.author}</span>}
                  {metadata.durationSec ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{formatDuration(metadata.durationSec)}</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* Embedded Player for YouTube / SoundCloud / Dailymotion */}
          {showEmbedPlayer && metadata?.embedUrl && (
            <div className="rounded-2xl overflow-hidden border border-stone-200 dark:border-[#292929] bg-black aspect-video">
              <iframe
                src={metadata.embedUrl}
                title={metadata.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Permission Status Banner */}
          {permission.allowed ? (
            <div className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Permitted Download Available</p>
                <p className="opacity-90 mt-0.5">{permission.reason}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs space-y-2 text-amber-800 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                {permission.status === 'unsupported' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#FFD21F]" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold text-stone-900 dark:text-white">
                    {permission.status === 'official_view'
                      ? 'Official Viewing / Playback Only'
                      : permission.status === 'requires_credentials'
                        ? 'Authorized API Credentials Required'
                        : permission.status === 'android_saf'
                          ? 'Local Android Storage Required'
                          : 'Download Not Permitted'}
                  </p>
                  <p className="text-stone-700 dark:text-[#CCCCCC] leading-relaxed">
                    {permission.reason}
                  </p>
                </div>
              </div>

              {permission.setupInstructions && (
                <div className="rounded-lg bg-black/5 dark:bg-[#121212] p-2.5 text-[11px] text-stone-700 dark:text-[#999999] space-y-1">
                  <p className="font-medium text-stone-900 dark:text-white">Setup Instructions</p>
                  <p>{permission.setupInstructions}</p>
                  {permission.requiredEnvVars && (
                    <p className="font-mono-nums text-[#B45309] dark:text-[#FFD21F]">
                      Env: {permission.requiredEnvVars.join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Video Formats */}
          {videoFormats.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-[#999999]">
                <Film className="w-3.5 h-3.5" />
                <span>Video Formats</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {videoFormats.map((fmt) => {
                  const active = fmt.id === selectedFormat?.id;
                  return (
                    <button
                      key={fmt.id}
                      onClick={() => {
                        setSelectedFormatId(fmt.id);
                        setDuplicateWarning(false);
                      }}
                      className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition ${
                        active
                          ? 'border-[#FFD21F] bg-[#FFD21F]/10 text-stone-900 dark:text-white'
                          : 'border-stone-200 dark:border-[#292929] bg-stone-50 dark:bg-[#191919] text-stone-700 dark:text-[#CCCCCC] hover:border-stone-300 dark:hover:border-[#444]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-semibold text-sm">{fmt.quality}</span>
                        <span className="text-xs text-stone-500 dark:text-[#999999]">
                          {fmt.format} · {fmt.resumable ? 'Resumable' : 'Standard'}
                        </span>
                      </div>
                      <span className="text-xs font-mono-nums text-stone-600 dark:text-[#CCCCCC] shrink-0">
                        {fmt.sizeBytes ? formatBytes(fmt.sizeBytes) : 'Stream'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Audio Formats */}
          {audioFormats.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-[#999999]">
                <Music className="w-3.5 h-3.5" />
                <span>Audio Formats</span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {audioFormats.map((fmt) => {
                  const active = fmt.id === selectedFormat?.id;
                  return (
                    <button
                      key={fmt.id}
                      onClick={() => {
                        setSelectedFormatId(fmt.id);
                        setDuplicateWarning(false);
                      }}
                      className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition ${
                        active
                          ? 'border-[#FFD21F] bg-[#FFD21F]/10 text-stone-900 dark:text-white'
                          : 'border-stone-200 dark:border-[#292929] bg-stone-50 dark:bg-[#191919] text-stone-700 dark:text-[#CCCCCC] hover:border-stone-300 dark:hover:border-[#444]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-semibold text-sm">{fmt.format}</span>
                        <span className="text-xs text-stone-500 dark:text-[#999999]">{fmt.quality}</span>
                      </div>
                      <span className="text-xs font-mono-nums text-stone-600 dark:text-[#CCCCCC] shrink-0">
                        {fmt.sizeBytes ? formatBytes(fmt.sizeBytes) : 'Stream'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Duplicate Warning */}
          {duplicateWarning && (
            <div className="rounded-xl bg-[#FFD21F]/15 border border-[#FFD21F]/40 p-3 text-xs space-y-2">
              <p className="font-semibold text-stone-900 dark:text-white">
                This file is already in your downloads.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => handleDownloadClick(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#FFD21F] text-[#121212] font-semibold"
                >
                  Download Again
                </button>
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-[#292929] text-stone-800 dark:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="p-4 border-t border-stone-200 dark:border-[#292929] bg-white dark:bg-[#181818] space-y-2 pb-safe">
          {permission.allowed && selectedFormat ? (
            <button
              onClick={() => handleDownloadClick(false)}
              className="w-full min-h-[48px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold text-sm flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.99] transition"
            >
              <Download className="w-4 h-4" />
              Download {selectedFormat.quality} ({selectedFormat.format})
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              {metadata?.embedUrl && !showEmbedPlayer && (
                <button
                  onClick={() => setShowEmbedPlayer(true)}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#FFD21F] text-[#12121F] font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Embedded Video
                </button>
              )}
              {permission.status === 'android_saf' && onOpenStatusSaver ? (
                <button
                  onClick={() => {
                    onClose();
                    onOpenStatusSaver();
                  }}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#FFD21F] text-[#121212] font-bold text-sm flex items-center justify-center gap-2"
                >
                  Open WhatsApp Status Saver
                </button>
              ) : (
                metadata?.officialWatchUrl && (
                  <a
                    href={metadata.officialWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[48px] rounded-xl border border-stone-300 dark:border-[#292929] bg-stone-100 dark:bg-[#191919] text-stone-900 dark:text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {permission.officialActionLabel || `Open on ${result.platformName}`}
                  </a>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
