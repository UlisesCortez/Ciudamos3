// src/context/UsersContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@Ciudamos:blockedUsers';

type UsersCtx = {
  blocked: Set<string>;
  isBlocked: (userId?: string) => boolean;
  blockUser: (userId: string) => Promise<void>;
  unblockUser: (userId: string) => Promise<void>;
};

const Ctx = createContext<UsersCtx | null>(null);

export const UsersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [blocked, setBlocked] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setBlocked(new Set(JSON.parse(raw)));
      } catch {}
    })();
  }, []);

  const persist = useCallback(async (next: Set<string>) => {
    setBlocked(new Set(next));
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
  }, []);

  const isBlocked = useCallback((userId?: string) => {
    if (!userId) return false;
    return blocked.has(userId);
  }, [blocked]);

  const blockUser = useCallback(async (userId: string) => {
    const next = new Set(blocked);
    next.add(userId);
    await persist(next);
  }, [blocked, persist]);

  const unblockUser = useCallback(async (userId: string) => {
    const next = new Set(blocked);
    next.delete(userId);
    await persist(next);
  }, [blocked, persist]);

  const value = useMemo(
    () => ({ blocked, isBlocked, blockUser, unblockUser }),
    [blocked, isBlocked, blockUser, unblockUser]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useUsers = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useUsers must be used within UsersProvider');
  return ctx;
};
