import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ClipboardPaste,
  Download,
  ExternalLink,
  History,
  Loader2,
  Music,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PlatformIcon } from '../components/PlatformIcon';
import {
  SUPPORTED_PLATFORMS,
  detectPlatformFromUrl,
  extractUrlFromSharedText,
  getPlatformLabel,
  type PlatformGuide,
} from '../providers/platformRegistry';
import { inspectMediaUrl, searchYouTubeOfficial } from '../services/apiClient';
import {
  addSearchHistoryEntry,
  clearSearchHistory,
  getSearchHistory,
} from '../services/indexedDb';
import { useSettings } from '../settings/SettingsContext';
import type {
  DownloadTask,
  ProviderInspectResult,
  YouTubeSearchItem,
} from '../types/media';
import { QUICK_SAMPLE_MEDIA } from '../utils/constants';

type TopCategory = 'search' | 'youtube' | 'music' | 'more';

interface DownloadPageProps {
  onInspectResult: (result: ProviderInspectResult) => void;
  recentTasks: DownloadTask[];
}

export const DownloadPage: React.FC<DownloadPageProps> = ({
  onInspectResult,
  recentTasks,
}) => {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [category, setCategory] = useState<TopCategory>('search');
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [selectedGuide, setSelectedGuide] = useState<PlatformGuide | null>(null);
  const [clipboardBannerUrl, setClipboardBannerUrl] = useState<string | null>(null);

  // YouTube official search state
  const [ytQuery, setYtQuery] = useState('');
  const [ytLoading, setYtLoading] = useState(false);
  const [ytResults, setYtResults] = useState<YouTubeSearchItem[]>([]);
  const [ytSetupMsg, setYtSetupMsg] = useState<string | null>(null);
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void getSearchHistory().then(setSearchHistory);
  }, []);

  // Auto-detect copied links if enabled and permission granted
  useEffect(() => {
    if (!settings.autoDetectClipboard) return;
    const checkClipboard = async () => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.readText) return;
        const perm = await navigator.permissions?.query({
          name: 'clipboard-read' as PermissionName,
        });
        if (perm && perm.state !== 'granted') return;
        const text = await navigator.clipboard.readText();
        const url = extractUrlFromSharedText(text);
        if (url && url !== inputVal) {
          setClipboardBannerUrl(url);
        }
      } catch {
        // Browser blocked silent clipboard read
      }
    };
    window.addEventListener('focus', checkClipboard);
    return () => window.removeEventListener('focus', checkClipboard);
  }, [inputVal, settings.autoDetectClipboard]);

  const detectedPlatform = detectPlatformFromUrl(inputVal);

  const handleInspect = async (targetUrl?: string) => {
    const raw = (targetUrl ?? inputVal).trim();
    if (!raw) {
      setErrorMsg('Please paste a video, audio, or direct media URL.');
      return;
    }

    const extracted = extractUrlFromSharedText(raw) || raw;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const updatedHist = await addSearchHistoryEntry(extracted);
      setSearchHistory(updatedHist);
      const result = await inspectMediaUrl(extracted, controller.signal);
      onInspectResult(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not inspect this link. Please check the URL and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMsg('Clipboard is empty. Copy a video link first.');
        return;
      }
      const extracted = extractUrlFromSharedText(text) || text.trim();
      setInputVal(extracted);
      setErrorMsg(null);
      await handleInspect(extracted);
    } catch {
      setErrorMsg('Clipboard permission denied. Paste the link manually into the box.');
    }
  };

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = ytQuery.trim();
    if (!q) return;
    if (q.startsWith('http://') || q.startsWith('https://')) {
      await handleInspect(q);
      return;
    }
    setYtLoading(true);
    setYtSetupMsg(null);
    try {
      const resp = await searchYouTubeOfficial(q);
      if (!resp.configured) {
        setYtSetupMsg(resp.setupMessage || 'YouTube Data API key is not configured.');
        setYtResults([]);
      } else {
        setYtResults(resp.items);
      }
    } catch (err) {
      setYtSetupMsg(err instanceof Error ? err.message : 'YouTube search failed.');
    } finally {
      setYtLoading(false);
    }
  };

  const tabClass = (active: boolean) =>
    `relative px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors min-h-[44px] ${
      active
        ? 'text-stone-900 dark:text-white font-semibold'
        : 'text-stone-500 dark:text-[#999999] hover:text-stone-800 dark:hover:text-zinc-200'
    }`;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Top Category Header (Search / YouTube / Music / More) */}
      <header className="sticky top-0 z-30 bg-[#f5f5f4]/95 dark:bg-[#121212]/95 backdrop-blur-md border-b border-stone-200 dark:border-[#292929]/70 pt-safe">
        <div className="flex items-center justify-center sm:justify-start gap-4 sm:gap-7 px-4 max-w-4xl mx-auto">
          {(
            [
              ['search', 'Search'],
              ['youtube', 'YouTube'],
              ['music', 'Music'],
              ['more', 'More'],
            ] as const
          ).map(([id, label]) => {
            const active = category === id;
            return (
              <button
                key={id}
                onClick={() => setCategory(id)}
                className={tabClass(active)}
              >
                {label}
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-full bg-[#FFD21F]" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* SEARCH TAB */}
      {category === 'search' && (
        <div className="relative flex-1 px-4 pt-6 pb-8 space-y-7 max-w-3xl mx-auto w-full">
          {/* Subtle Dark Angled Glass Mosaic Atmosphere */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden opacity-35 dark:opacity-40"
          >
            <div className="grid grid-cols-6 gap-3 -rotate-12 -translate-y-8 scale-110">
              {SUPPORTED_PLATFORMS.slice(0, 12).map((p) => (
                <div
                  key={p.id}
                  className="h-14 rounded-2xl bg-stone-200/70 dark:bg-[#191919] border border-stone-300/40 dark:border-[#292929] flex items-center justify-center opacity-50"
                >
                  <PlatformIcon platform={p.id} className="w-6 h-6" />
                </div>
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#f5f5f4]/70 dark:via-[#121212]/75 to-[#f5f5f4] dark:to-[#121212]" />
          </div>

          {/* Brand & Search Hero */}
          <section className="relative z-10 pt-6 sm:pt-10 space-y-6">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="/src/assets/images/flashdown_app_icon_1795711096484.jpg"
                  alt="FlashDown"
                  className="w-9 h-9 rounded-xl object-cover border border-[#292929]"
                />
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FFD21F]">
                  FlashDown
                </h1>
              </div>
              <p className="text-xs text-stone-500 dark:text-[#999999] max-w-sm">
                Paste a permitted media link or share directly from any mobile app.
              </p>
            </div>

            {/* Clipboard Auto-Detected Banner */}
            {clipboardBannerUrl && (
              <div className="rounded-2xl bg-white dark:bg-[#191919] border border-[#FFD21F]/50 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#B45309] dark:text-[#FFD21F]">
                    Copied link detected
                  </p>
                  <p className="text-xs text-stone-600 dark:text-[#999999] truncate">
                    {clipboardBannerUrl}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setInputVal(clipboardBannerUrl);
                    void handleInspect(clipboardBannerUrl);
                    setClipboardBannerUrl(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Inspect
                </button>
              </div>
            )}

            {/* Main Search / URL Input Bar (inspired by Screenshot 1) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleInspect();
              }}
              className="space-y-2.5"
            >
              <div className="flex items-center gap-2 rounded-full bg-white dark:bg-[#191919] border border-stone-300 dark:border-[#292929] focus-within:border-[#FFD21F] px-3 py-1.5 shadow-sm transition-colors">
                <span className="w-9 h-9 flex items-center justify-center text-stone-400 dark:text-[#999999] shrink-0">
                  <Download className="w-4 h-4" />
                </span>

                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => {
                    setInputVal(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Paste video link or search to download"
                  aria-label="Paste video link or search to download"
                  className="flex-1 min-w-0 bg-transparent text-sm text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-[#999999] focus:outline-none py-2"
                />

                {inputVal ? (
                  <button
                    type="button"
                    onClick={() => setInputVal('')}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-white"
                    aria-label="Clear link"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handlePaste()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-stone-600 dark:text-[#CCCCCC] hover:bg-stone-100 dark:hover:bg-[#292929] shrink-0"
                    title="Paste URL from clipboard"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-[#FFD21F]" />
                    <span className="hidden sm:inline">Paste</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  aria-label="Inspect and download URL"
                  className="w-10 h-10 rounded-full bg-[#FFD21F] text-[#121212] flex items-center justify-center shrink-0 hover:brightness-95 active:scale-95 transition disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Search className="w-5 h-5 stroke-[2.5]" />
                  )}
                </button>
              </div>

              {/* Live Platform Detection & Error Feedback */}
              {detectedPlatform && inputVal.trim() && !errorMsg && (
                <div className="flex items-center justify-center gap-2 text-xs text-stone-500 dark:text-[#999999]">
                  <span>Detected platform:</span>
                  <span className="font-semibold text-stone-900 dark:text-[#FFD21F]">
                    {getPlatformLabel(detectedPlatform)}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-600 dark:text-red-300 text-center"
                >
                  {errorMsg}
                </div>
              )}
            </form>
          </section>

          {/* Permitted Quick-Test Media & Official Embeds */}
          <section className="relative z-10 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-800 dark:text-white">
                Try Permitted Media & Embeds
              </h2>
              <button
                onClick={() => setCategory('more')}
                className="text-xs font-medium text-[#B45309] dark:text-[#FFD21F] inline-flex items-center gap-1"
              >
                All platforms <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {QUICK_SAMPLE_MEDIA.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => {
                    setInputVal(sample.url);
                    void handleInspect(sample.url);
                  }}
                  className="text-left rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] hover:border-[#FFD21F]/60 p-3.5 transition space-y-2.5 group"
                >
                  <div className="flex items-center gap-3">
                    {sample.thumbnailUrl ? (
                      <img
                        src={sample.thumbnailUrl}
                        alt={sample.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-stone-200 dark:border-[#292929]"
                      />
                    ) : (
                      <PlatformIcon platform="youtube" className="w-12 h-12 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-900 dark:text-white line-clamp-2 group-hover:text-[#B45309] dark:group-hover:text-[#FFD21F]">
                        {sample.title}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-[#999999] mt-0.5 truncate">
                        {sample.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Recent Queue Summary */}
          {recentTasks.length > 0 && (
            <section className="relative z-10 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Downloads</h2>
                <button
                  onClick={() => navigate('/play')}
                  className="text-xs font-medium text-[#B45309] dark:text-[#FFD21F]"
                >
                  Manage Queue ({recentTasks.length})
                </button>
              </div>
              <div className="space-y-2">
                {recentTasks.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => navigate('/play')}
                    className="w-full rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-3 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{t.title}</p>
                      <p className="text-[11px] text-stone-500 dark:text-[#999999] mt-0.5 font-mono-nums">
                        {t.platformName} · {t.quality} · {t.status} ({t.progress.toFixed(0)}%)
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#FFD21F] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Search History */}
          {searchHistory.length > 0 && (
            <section className="relative z-10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500 dark:text-[#999999]">
                  <History className="w-3.5 h-3.5" />
                  <span>Recent Links</span>
                </div>
                <button
                  onClick={() => {
                    void clearSearchHistory().then(() => setSearchHistory([]));
                  }}
                  className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-red-400 min-h-[32px] px-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
              <div className="space-y-1.5">
                {searchHistory.slice(0, 5).map((entry) => (
                  <button
                    key={entry}
                    onClick={() => {
                      setInputVal(entry);
                      void handleInspect(entry);
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] text-xs text-stone-700 dark:text-[#CCCCCC] truncate hover:border-[#FFD21F]/50"
                  >
                    {entry}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Download Tips */}
          <section className="relative z-10 rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309] dark:text-[#FFD21F]">
              <Sparkles className="w-4 h-4" />
              <span>Share-to-Download Tip</span>
            </div>
            <p className="text-xs text-stone-600 dark:text-[#999999] leading-relaxed">
              Install FlashDown to your home screen to appear in your Android Share Sheet. Sharing
              any permitted link automatically opens FlashDown and prepares your download.
            </p>
          </section>
        </div>
      )}

      {/* YOUTUBE TAB */}
      {category === 'youtube' && (
        <div className="px-4 py-6 max-w-3xl mx-auto w-full space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">YouTube Discovery & Official Player</h2>
            <p className="text-xs text-stone-500 dark:text-[#999999]">
              Search via official YouTube Data API v3 or paste a YouTube link for instant oEmbed metadata and embedded playback.
            </p>
          </div>

          <form onSubmit={handleYouTubeSearch} className="flex gap-2">
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="Search YouTube or paste youtube.com link..."
              className="flex-1 min-h-[44px] rounded-xl bg-white dark:bg-[#191919] border border-stone-300 dark:border-[#292929] px-4 text-sm focus:outline-none focus:border-[#FFD21F]"
            />
            <button
              type="submit"
              disabled={ytLoading}
              className="min-h-[44px] px-5 rounded-xl bg-[#FFD21F] text-[#121212] font-semibold text-sm flex items-center gap-2 shrink-0"
            >
              {ytLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Go
            </button>
          </form>

          {activeEmbedUrl && (
            <div className="rounded-2xl overflow-hidden border border-[#292929] bg-black aspect-video">
              <iframe
                src={activeEmbedUrl}
                title="YouTube Embedded Player"
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {ytSetupMsg && (
            <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 space-y-3 text-xs">
              <p className="font-semibold text-[#B45309] dark:text-[#FFD21F]">
                Official YouTube Search Configuration
              </p>
              <p className="text-stone-600 dark:text-[#999999] leading-relaxed">{ytSetupMsg}</p>
              <button
                onClick={() => void handleInspect('https://www.youtube.com/watch?v=aqz-KE-bpKQ')}
                className="px-4 py-2 rounded-xl bg-[#FFD21F] text-[#121212] font-semibold"
              >
                Test Official YouTube oEmbed Video
              </button>
            </div>
          )}

          {ytResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ytResults.map((item) => (
                <div
                  key={item.videoId}
                  className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] overflow-hidden flex flex-col"
                >
                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover"
                    />
                  )}
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold line-clamp-2">{item.title}</h3>
                      <p className="text-[11px] text-stone-500 dark:text-[#999999] mt-1">
                        {item.channelTitle}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setActiveEmbedUrl(item.embedUrl)}
                        className="flex-1 min-h-[38px] rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play Here
                      </button>
                      <a
                        href={item.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 rounded-xl border border-stone-300 dark:border-[#292929] text-xs flex items-center justify-center"
                        aria-label="Open on YouTube"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MUSIC TAB */}
      {category === 'music' && (
        <div className="px-4 py-6 max-w-3xl mx-auto w-full space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">Music & Audio Downloader</h2>
            <p className="text-xs text-stone-500 dark:text-[#999999]">
              Download permitted MP3, M4A, AAC, WAV, and OGG audio links or play SoundCloud tracks via official embed.
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/src/assets/images/sample_audio_cover_1795711098671.jpg"
                alt="Midnight Synth Session"
                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#292929]"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">Midnight Synth Session</p>
                <p className="text-xs text-stone-500 dark:text-[#999999]">
                  MP3 · 192kbps · Permitted Sample Track
                </p>
              </div>
            </div>
            <button
              onClick={() => void handleInspect('/api/samples/midnight-session.mp3')}
              className="min-h-[42px] px-4 rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold shrink-0 flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Get MP3
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleInspect();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Paste .mp3 / .m4a / .wav or SoundCloud URL..."
              className="flex-1 min-h-[44px] rounded-xl bg-white dark:bg-[#191919] border border-stone-300 dark:border-[#292929] px-4 text-sm focus:outline-none focus:border-[#FFD21F]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#FFD21F] text-[#121212] font-semibold text-sm flex items-center gap-1.5 shrink-0"
            >
              <Music className="w-4 h-4" />
              Inspect
            </button>
          </form>
        </div>
      )}

      {/* MORE / PLATFORMS TAB (Screenshots 3 & 4) */}
      {category === 'more' && (
        <div className="px-4 py-5 max-w-5xl mx-auto w-full space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SUPPORTED_PLATFORMS.map((platform) => (
              <div
                key={platform.id}
                className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-5 min-h-[126px] flex flex-col justify-between"
              >
                {/* Top Row: Download Arrow + Platform Name */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-stone-400 dark:text-[#999999] shrink-0" />
                    <span className="text-base font-semibold text-stone-900 dark:text-white">
                      {platform.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-stone-500 dark:text-[#999999]">
                    {platform.statusLabel}
                  </span>
                </div>

                {/* Bottom Left: Yellow "How to start" CTA */}
                <div className="relative z-10 mt-5 flex items-center justify-between">
                  <button
                    onClick={() => setSelectedGuide(platform)}
                    className="min-h-[38px] px-5 rounded-full bg-[#FFD21F] text-[#121212] text-xs font-bold hover:brightness-95 active:scale-95 transition"
                  >
                    How to start
                  </button>
                </div>

                {/* Angled Decorative Platform Emblem Bottom-Right (inspired by Screenshots 3 & 4) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-2 -right-2 rotate-[-12deg] opacity-65"
                >
                  <PlatformIcon platform={platform.id} className="w-16 h-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Platform How-To-Start Modal */}
      {selectedGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181818] border-t sm:border border-stone-200 dark:border-[#292929] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <PlatformIcon platform={selectedGuide.id} className="w-9 h-9" />
                <div>
                  <h3 className="text-base font-bold">{selectedGuide.name}</h3>
                  <p className="text-xs text-stone-500 dark:text-[#999999]">
                    {selectedGuide.statusLabel}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedGuide(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-stone-500 dark:text-[#999999]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 dark:text-[#CCCCCC] leading-relaxed">
              {selectedGuide.shortDescription}
            </p>

            <ol className="space-y-2 text-xs text-stone-700 dark:text-[#CCCCCC] list-decimal list-inside">
              {selectedGuide.howToSteps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>

            <p className="text-[11px] text-stone-500 dark:text-[#999999]">
              {selectedGuide.linkHandlingNote}
            </p>

            <div className="flex gap-2 pt-2">
              {selectedGuide.id === 'whatsapp' ? (
                <button
                  onClick={() => {
                    setSelectedGuide(null);
                    navigate('/settings?tool=whatsapp');
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold"
                >
                  Open Status Saver
                </button>
              ) : selectedGuide.sampleTestUrl ? (
                <button
                  onClick={() => {
                    const testUrl = selectedGuide.sampleTestUrl!;
                    setSelectedGuide(null);
                    setCategory('search');
                    setInputVal(testUrl);
                    void handleInspect(testUrl);
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold"
                >
                  Try Official Sample Link
                </button>
              ) : (
                <button
                  onClick={() => {
                    setSelectedGuide(null);
                    setCategory('search');
                  }}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] text-xs font-bold"
                >
                  Paste {selectedGuide.name} Link
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
