'use client';

// The signed-in person's own record (/users/me), with more than the session carries.
import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export function useMe() {
  const { user } = useAuth() as any;
  const uid = user?.id ?? user?._id;
  const [me, setMe] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    if (!uid) return;
    setFailed(false);
    try {
      const r: any = await apiClient.getCurrentUser();
      setMe(r?.user ?? r);
    } catch { setFailed(true); }
  }, [uid]);
  useEffect(() => { void load(); }, [load]);
  return { me, failed, reload: load, setMe };
}

export const isRealPhone = (p?: string) => /^\+?\d{8,15}$/.test((p ?? '').trim());
export const isEarner = (role?: string) => ['host', 'landlord', 'agent'].includes(role ?? '');
/** The server's own error codes */
export const errorCode = (e: any): string => String(e?.response?.data?.code ?? e?.response?.data?.message?.code ?? '');
export const errorStatus = (e: any): number => Number(e?.response?.status ?? 0);
