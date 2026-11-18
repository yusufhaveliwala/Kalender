import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_OFFLINE_MESSAGE,
  SiteStatus,
  subscribeToSiteStatus,
  updateSiteOnlineStatus
} from '../services/siteStatusService';

interface SiteStatusContextType {
  isOnline: boolean;
  offlineMessage: string;
  updatedAt: any;
  loadingStatus: boolean;
  updatingStatus: boolean;
  statusError: string | null;
  setSiteStatus: (isOnline: boolean, message?: string) => Promise<void>;
  toggleSiteStatus: () => Promise<void>;
}

const SiteStatusContext = createContext<SiteStatusContextType | undefined>(undefined);
const CACHED_STATUS_KEY = 'kalandar_site_status_cache';

export const SiteStatusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<SiteStatus>(() => {
    try {
      const raw = localStorage.getItem(CACHED_STATUS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          id: 'siteStatus',
          isOnline: parsed.isOnline !== false,
          offlineMessage: parsed.offlineMessage || DEFAULT_OFFLINE_MESSAGE
        };
      }
    } catch {}
    return {
      id: 'siteStatus',
      isOnline: true,
      offlineMessage: DEFAULT_OFFLINE_MESSAGE
    };
  });
  const [loadingStatus, setLoadingStatus] = useState<boolean>(false);
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToSiteStatus(
      (next) => {
        setStatus(next);
        setLoadingStatus(false);
        setStatusError(null);
        try {
          localStorage.setItem(
            CACHED_STATUS_KEY,
            JSON.stringify({ isOnline: next.isOnline, offlineMessage: next.offlineMessage })
          );
        } catch {}
      },
      (err) => {
        console.warn('Site status listener warning:', err);
        setLoadingStatus(false);
      }
    );
    return () => unsub();
  }, []);

  const setSiteStatus = async (nextOnline: boolean, message?: string) => {
    setUpdatingStatus(true);
    setStatusError(null);
    const prev = status;
    const nextMsg = (message ?? status.offlineMessage ?? DEFAULT_OFFLINE_MESSAGE).trim().slice(0, 300);

    // Optimistic update for instant admin reaction
    setStatus({
      id: 'siteStatus',
      isOnline: nextOnline,
      offlineMessage: nextMsg
    });

    try {
      await updateSiteOnlineStatus(nextOnline, nextMsg);
    } catch (err: any) {
      setStatus(prev);
      setStatusError(err?.message || 'Failed to update site online/offline status.');
      throw err;
    } finally {
      setUpdatingStatus(false);
    }
  };

  const toggleSiteStatus = async () => {
    await setSiteStatus(!status.isOnline, status.offlineMessage);
  };

  return (
    <SiteStatusContext.Provider
      value={{
        isOnline: status.isOnline,
        offlineMessage: status.offlineMessage,
        updatedAt: status.updatedAt,
        loadingStatus,
        updatingStatus,
        statusError,
        setSiteStatus,
        toggleSiteStatus
      }}
    >
      {children}
    </SiteStatusContext.Provider>
  );
};

export const useSiteStatus = (): SiteStatusContextType => {
  const ctx = useContext(SiteStatusContext);
  if (!ctx) {
    throw new Error('useSiteStatus must be used within a SiteStatusProvider');
  }
  return ctx;
};
