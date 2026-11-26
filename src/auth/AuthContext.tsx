import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  deleteCurrentUserAccountAndData,
  ensureUserProfile,
  signInWithGoogle,
  signOutUser,
} from '../services/firebase';
import { DEFAULT_SETTINGS, getLocalSettings } from '../services/indexedDb';

interface AuthContextValue {
  user: User | null;
  isGuest: boolean;
  authReady: boolean;
  isAdmin: boolean;
  signInGoogle: () => Promise<void>;
  continueAsGuest: () => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ADMIN_EMAILS = ['shahinkhan28r@gmail.com'];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(true);
  const [authReady, setAuthReady] = useState<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setIsGuest(false);
        try {
          const localSettings = await getLocalSettings();
          await ensureUserProfile(
            nextUser.uid,
            nextUser.email || '',
            nextUser.displayName || 'FlashDown User',
            nextUser.photoURL || '',
            localSettings || DEFAULT_SETTINGS
          );
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
        }
      } else {
        setIsGuest(true);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const signInGoogle = async () => {
    await signInWithGoogle();
  };

  const continueAsGuest = () => {
    setIsGuest(true);
  };

  const logout = async () => {
    await signOutUser();
    setIsGuest(true);
  };

  const deleteAccount = async () => {
    await deleteCurrentUserAccountAndData();
    setIsGuest(true);
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const isAdmin = Boolean(
    user?.email && user.emailVerified && ADMIN_EMAILS.includes(user.email.toLowerCase())
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        authReady,
        isAdmin,
        signInGoogle,
        continueAsGuest,
        logout,
        deleteAccount,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
