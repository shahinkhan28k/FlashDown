import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getAdminOverview, updateAdminConfig } from '../services/apiClient';
import { formatBytes } from '../utils/formatters';

export const AdminPage: React.FC = () => {
  const { user, isAdmin, getIdToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminOverview>> | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [rateLimit, setRateLimit] = useState(60);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(500);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Missing Firebase ID token.');
      const overview = await getAdminOverview(token);
      setData(overview);
      setMaintenanceMode(overview.config.maintenanceMode);
      setRateLimit(overview.config.rateLimitPerMinute);
      setMaxFileSizeMb(overview.config.maxFileSizeMb);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAdmin]);

  if (!isAdmin) {
    return (
      <div className="px-4 py-12 max-w-md mx-auto text-center space-y-3">
        <ShieldCheck className="w-10 h-10 text-[#FFD21F] mx-auto" />
        <h1 className="text-lg font-bold">Administrator Access Required</h1>
        <p className="text-xs text-stone-500 dark:text-[#999999]">
          Sign in with an authorized administrator Google account in Settings to view server telemetry and configuration.
        </p>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Missing Firebase ID token.');
      await updateAdminConfig(token, {
        maintenanceMode,
        rateLimitPerMinute: rateLimit,
        maxFileSizeMb,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Activity className="w-5 h-5 text-[#FFD21F]" />
          <h1 className="text-xl font-bold font-display">Admin Console</h1>
        </div>
        <button
          onClick={() => void loadData()}
          className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 dark:border-[#292929] text-xs font-medium inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4">
              <p className="text-xs text-stone-500 dark:text-[#999999]">Active Sessions</p>
              <p className="text-2xl font-bold font-mono-nums mt-1">
                {data.telemetry.activeSessions}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4">
              <p className="text-xs text-stone-500 dark:text-[#999999]">Link Inspections</p>
              <p className="text-2xl font-bold font-mono-nums mt-1">
                {data.telemetry.totalInspections}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4">
              <p className="text-xs text-stone-500 dark:text-[#999999]">Streams Served</p>
              <p className="text-2xl font-bold font-mono-nums mt-1">
                {data.telemetry.totalStreams}
              </p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4">
              <p className="text-xs text-stone-500 dark:text-[#999999]">Total Traffic</p>
              <p className="text-2xl font-bold font-mono-nums mt-1">
                {formatBytes(data.telemetry.totalBytesServed)}
              </p>
            </div>
          </div>

          {/* Runtime Config */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-5 space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold">Runtime Guardrails & Configuration</h2>
            <label className="flex items-center justify-between">
              <span className="font-medium">Maintenance Mode</span>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="w-5 h-5 accent-[#FFD21F]"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Rate Limit (requests / min)</label>
                <input
                  type="number"
                  min={5}
                  max={1000}
                  value={rateLimit}
                  onChange={(e) => setRateLimit(Number(e.target.value))}
                  className="w-full rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] p-2.5 font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Max Stream File Size (MB)</label>
                <input
                  type="number"
                  min={10}
                  max={2048}
                  value={maxFileSizeMb}
                  onChange={(e) => setMaxFileSizeMb(Number(e.target.value))}
                  className="w-full rounded-xl bg-stone-100 dark:bg-[#121212] border border-stone-300 dark:border-[#292929] p-2.5 font-mono-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 rounded-xl bg-[#FFD21F] text-[#121212] font-bold inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Apply Runtime Config'}
            </button>
          </form>

          {/* Provider Credential Status */}
          <div className="rounded-2xl bg-white dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold">Provider Availability</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.providers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-stone-200 dark:border-[#292929] px-3.5 py-2.5 flex items-center justify-between"
                >
                  <span className="font-medium">{p.name}</span>
                  <span className={p.configured ? 'text-emerald-400 font-semibold' : 'text-stone-500'}>
                    {p.configured ? 'Configured' : 'Public / Unconfigured'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
