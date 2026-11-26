import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  deleteUser,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LocalMediaItem, PlaylistItem, UserSettings } from '../types/media';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function sanitizeId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || `id_${Date.now()}`;
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  photoURL: string,
  settings: UserSettings
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: safeUid,
        email: email.slice(0, 200),
        displayName: (displayName || 'FlashDown User').slice(0, 120),
        photoURL: (photoURL || '').slice(0, 500),
        wifiOnly: settings.wifiOnly,
        mobileDataWarning: settings.mobileDataWarning,
        maxConcurrentDownloads: Math.min(6, Math.max(1, settings.maxConcurrentDownloads)),
        defaultVideoQuality: settings.defaultVideoQuality,
        defaultAudioQuality: settings.defaultAudioQuality,
        autoDetectClipboard: settings.autoDetectClipboard,
        autoDownloadSharedLinks: settings.autoDownloadSharedLinks,
        theme: settings.theme,
        language: settings.language.slice(0, 16),
        notificationsEnabled: settings.notificationsEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUserSettingsToFirestore(
  uid: string,
  settings: UserSettings
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      wifiOnly: settings.wifiOnly,
      mobileDataWarning: settings.mobileDataWarning,
      maxConcurrentDownloads: Math.min(6, Math.max(1, settings.maxConcurrentDownloads)),
      defaultVideoQuality: settings.defaultVideoQuality,
      defaultAudioQuality: settings.defaultAudioQuality,
      autoDetectClipboard: settings.autoDetectClipboard,
      autoDownloadSharedLinks: settings.autoDownloadSharedLinks,
      theme: settings.theme,
      language: settings.language.slice(0, 16),
      notificationsEnabled: settings.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDownloadRecordToFirestore(
  uid: string,
  item: LocalMediaItem
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(item.id);
  const path = `users/${safeUid}/downloads/${safeId}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'downloads', safeId), {
      id: safeId,
      userId: safeUid,
      title: item.title.slice(0, 240) || 'Downloaded Media',
      url: item.sourceUrl.slice(0, 2048),
      platform: item.platform,
      format: item.format.slice(0, 24),
      quality: item.quality.slice(0, 32),
      mimeType: item.mimeType.slice(0, 100),
      sizeBytes: Math.max(0, Math.round(item.sizeBytes)),
      durationSec: Math.max(0, Math.round(item.durationSec)),
      thumbnailUrl: (item.thumbnailUrl || '').slice(0, 1024),
      status: 'completed',
      isFavorite: Boolean(item.isFavorite),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleFirestoreFavorite(
  uid: string,
  downloadId: string,
  isFavorite: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(downloadId);
  const path = `users/${safeUid}/downloads/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', safeUid, 'downloads', safeId), {
      isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreDownload(
  uid: string,
  downloadId: string
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(downloadId);
  const path = `users/${safeUid}/downloads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'downloads', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncPlaylistToFirestore(
  uid: string,
  playlist: PlaylistItem
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(playlist.id);
  const path = `users/${safeUid}/playlists/${safeId}`;
  try {
    const ref = doc(db, 'users', safeUid, 'playlists', safeId);
    const snap = await getDoc(ref);
    const boundedIds = playlist.itemIds.slice(0, 100).map((id) => sanitizeId(id));
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: safeUid,
        name: playlist.name.slice(0, 80) || 'Playlist',
        itemIds: boundedIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: playlist.name.slice(0, 80) || 'Playlist',
        itemIds: boundedIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCurrentUserAccountAndData(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeUid = sanitizeId(user.uid);
  try {
    const batch = writeBatch(db);
    const downloadsSnap = await getDocs(collection(db, 'users', safeUid, 'downloads'));
    downloadsSnap.forEach((d) => batch.delete(d.ref));
    const playlistsSnap = await getDocs(collection(db, 'users', safeUid, 'playlists'));
    playlistsSnap.forEach((p) => batch.delete(p.ref));
    batch.delete(doc(db, 'users', safeUid));
    await batch.commit();
    await deleteUser(user);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}`);
  }
}
