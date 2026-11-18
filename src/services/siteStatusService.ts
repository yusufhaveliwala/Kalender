import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface SiteStatus {
  id: 'siteStatus';
  isOnline: boolean;
  offlineMessage: string;
  updatedAt?: any;
}

const COLLECTION = 'appSettings';
const DOC_ID = 'siteStatus';
const DOC_PATH = `${COLLECTION}/${DOC_ID}`;

export const DEFAULT_OFFLINE_MESSAGE =
  'Kalandar is temporarily offline for maintenance by the administrator. Please check back shortly.';

/**
 * Subscribes in real time to the global site online/offline status document.
 */
export function subscribeToSiteStatus(
  onUpdate: (status: SiteStatus) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, COLLECTION, DOC_ID);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({
          id: 'siteStatus',
          isOnline: true,
          offlineMessage: DEFAULT_OFFLINE_MESSAGE
        });
        return;
      }
      const data = snap.data();
      onUpdate({
        id: 'siteStatus',
        isOnline: data.isOnline !== false,
        offlineMessage:
          typeof data.offlineMessage === 'string' && data.offlineMessage.trim().length > 0
            ? data.offlineMessage
            : DEFAULT_OFFLINE_MESSAGE,
        updatedAt: data.updatedAt
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, DOC_PATH);
      } catch (wrappedErr: any) {
        if (onError) onError(wrappedErr);
      }
    }
  );
}

/**
 * Updates the global site status (online / offline) — strictly restricted to Admin by Firestore Security Rules.
 */
export async function updateSiteOnlineStatus(
  isOnline: boolean,
  offlineMessage?: string
): Promise<void> {
  const ref = doc(db, COLLECTION, DOC_ID);
  const cleanMessage = (offlineMessage ?? DEFAULT_OFFLINE_MESSAGE).trim().slice(0, 300);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        isOnline,
        offlineMessage: cleanMessage,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(ref, {
        id: 'siteStatus',
        isOnline,
        offlineMessage: cleanMessage,
        updatedAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}
