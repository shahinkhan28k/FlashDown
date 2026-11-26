import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Share2, ShieldAlert } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { extractUrlFromSharedText } from '../providers/platformRegistry';
import { inspectMediaUrl } from '../services/apiClient';
import { useSettings } from '../settings/SettingsContext';
import type { MediaFormat, ProviderInspectResult } from '../types/media';

interface ShareTargetPageProps {
  onStartDownload: (
    result: ProviderInspectResult,
    format: MediaFormat
  ) => { started: boolean; reason?: 'duplicate' | 'wifi_only' };
  onOpenFormatSheet: (result: ProviderInspectResult) => void;
}

export const ShareTargetPage: React.FC<ShareTargetPageProps> = ({
  onStartDownload,
  onOpenFormatSheet,
}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { settings } = useSettings();

  const [status, setStatus] = useState<'inspecting' | 'started' | 'needs_action' | 'error'>(
    'inspecting'
  );
  const [message, setMessage] = useState('Receiving shared link...');
  const [inspectResult, setInspectResult] = useState<ProviderInspectResult | null>(null);

  useEffect(() => {
    const rawUrl = searchParams.get('url') || '';
    const rawText = searchParams.get('text') || '';
    const autoFlag = searchParams.get('auto') === '1' || settings.autoDownloadSharedLinks;

    const extracted =
      extractUrlFromSharedText(rawUrl) || extractUrlFromSharedText(rawText) || rawUrl.trim();

    if (!extracted) {
      setStatus('error');
      setMessage('No valid link was found in the shared content.');
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        setMessage(`Inspecting shared link: ${extracted}`);
        const res = await inspectMediaUrl(extracted, controller.signal);
        setInspectResult(res);

        if (res.permission.allowed && res.formats.length > 0 && autoFlag) {
          const preferred =
            res.formats.find((f) =>
              f.quality.toLowerCase().includes(settings.defaultVideoQuality.toLowerCase())
            ) || res.formats[0];

          const dl = onStartDownload(res, preferred);
          if (dl.started) {
            setStatus('started');
            setMessage(
              `Auto-downloading "${res.metadata?.title || 'Media'}" (${preferred.quality})!`
            );
            setTimeout(() => navigate('/play'), 1200);
            return;
          }
        }

        setStatus('needs_action');
        setMessage(
          res.permission.allowed
            ? 'Choose your preferred format to start downloading.'
            : res.permission.reason
        );
        onOpenFormatSheet(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Failed to process shared URL.');
      }
    })();

    return () => controller.abort();
  }, [navigate, onOpenFormatSheet, onStartDownload, searchParams, settings.autoDownloadSharedLinks, settings.defaultVideoQuality]);

  return (
    <div className="px-4 py-12 max-w-md mx-auto w-full">
      <div className="rounded-3xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FFD21F]/15 text-[#FFD21F] flex items-center justify-center mx-auto">
          {status === 'inspecting' ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : status === 'started' ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-400" />
          ) : status === 'needs_action' ? (
            <Share2 className="w-6 h-6" />
          ) : (
            <ShieldAlert className="w-6 h-6 text-red-400" />
          )}
        </div>

        <h1 className="text-lg font-bold font-display">FlashDown Share Receiver</h1>
        <p className="text-xs text-stone-600 dark:text-[#CCCCCC] leading-relaxed break-words">
          {message}
        </p>

        <div className="flex gap-2 pt-2">
          <button
            onClick={() => navigate('/')}
            className="flex-1 min-h-[44px] rounded-xl border border-stone-300 dark:border-[#292929] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
          {inspectResult && (
            <button
              onClick={() => onOpenFormatSheet(inspectResult)}
              className="flex-1 min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold"
            >
              View Options
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
