import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { downloadManager } from '../download/downloadManager';
import {
  OperationType,
  db,
  handleFirestoreError,
  syncUserSettingsToFirestore,
} from '../services/firebase';
import {
  DEFAULT_SETTINGS,
  getLocalSettings,
  saveLocalSettings,
} from '../services/indexedDb';
import type { UserSettings } from '../types/media';

interface SettingsContextValue {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  resolvedTheme: 'dark' | 'light';
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function resolveTheme(pref: UserSettings['theme']): 'dark' | 'light' {
  if (pref === 'system') {
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return pref;
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [resolvedTheme, setResolvedTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    void getLocalSettings().then((loaded) => {
      setSettings(loaded);
      downloadManager.setMaxConcurrent(loaded.maxConcurrentDownloads);
    });
  }, []);

  // Apply .dark class to <html> and meta theme-color
  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(settings.theme);
      setResolvedTheme(next);
      const html = document.documentElement;
      if (next === 'dark') {
        html.classList.add('dark');
        document.body.classList.add('bg-[#121212]', 'text-white');
        document.body.classList.remove('bg-[#f5f5f4]', 'text-[#121212]');
      } else {
        html.classList.remove('dark');
        document.body.classList.remove('bg-[#121212]', 'text-white');
        document.body.classList.add('bg-[#f5f5f4]', 'text-[#121212]');
      }
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', next === 'dark' ? '#121212' : '#f5f5f4');
      }
    };

    apply();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  // Sync settings from Firestore when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const path = `users/${safeUid}`;
    const unsub = onSnapshot(
      doc(db, 'users', safeUid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserSettings>;
          setSettings((prev) => {
            const merged: UserSettings = {
              ...prev,
              wifiOnly: data.wifiOnly ?? prev.wifiOnly,
              mobileDataWarning: data.mobileDataWarning ?? prev.mobileDataWarning,
              maxConcurrentDownloads:
                data.maxConcurrentDownloads ?? prev.maxConcurrentDownloads,
              defaultVideoQuality: data.defaultVideoQuality ?? prev.defaultVideoQuality,
              defaultAudioQuality: data.defaultAudioQuality ?? prev.defaultAudioQuality,
              autoDetectClipboard: data.autoDetectClipboard ?? prev.autoDetectClipboard,
              autoDownloadSharedLinks:
                data.autoDownloadSharedLinks ?? prev.autoDownloadSharedLinks,
              theme: data.theme ?? prev.theme,
              language: (data.language as UserSettings['language']) ?? prev.language,
              notificationsEnabled:
                data.notificationsEnabled ?? prev.notificationsEnabled,
            };
            void saveLocalSettings(merged);
            downloadManager.setMaxConcurrent(merged.maxConcurrentDownloads);
            return merged;
          });
        }
      },
      (error) => {
        // Only surface permission issues if auth is verified
        if (user.emailVerified) {
          handleFirestoreError(error, OperationType.GET, path);
        }
      }
    );
    return () => unsub();
  }, [authReady, user]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const next: UserSettings = { ...settings, ...patch };
      setSettings(next);
      downloadManager.setMaxConcurrent(next.maxConcurrentDownloads);
      await saveLocalSettings(next);
      if (user && user.emailVerified) {
        await syncUserSettingsToFirestore(user.uid, next);
      }
    },
    [settings, user]
  );

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, resolvedTheme }}>
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
