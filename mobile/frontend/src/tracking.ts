import { useEffect } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './api/config';

const VISITOR_ID_KEY = 'mobile_view_tracking_visitor_id';
const SESSION_ID_KEY = 'mobile_view_tracking_session_id';
const SOURCE = 'mobile';
const HEARTBEAT_INTERVAL_MS = 30_000;

let visitorId: string | null = null;
let sessionId: string | null = null;

function createId(): string {
  const bytes = new Uint8Array(16);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function getVisitorId(): Promise<string> {
  if (visitorId) return visitorId;
  try {
    const stored = await AsyncStorage.getItem(VISITOR_ID_KEY);
    if (stored) {
      visitorId = stored;
      return stored;
    }
  } catch {
    // Fall back to an in-memory ID if storage is unavailable.
  }
  visitorId = createId();
  try {
    await AsyncStorage.setItem(VISITOR_ID_KEY, visitorId);
  } catch {
    // Presence still works for the current session.
  }
  return visitorId;
}

async function getSessionId(): Promise<string> {
  if (sessionId) return sessionId;
  try {
    const stored = await AsyncStorage.getItem(SESSION_ID_KEY);
    if (stored) {
      sessionId = stored;
      return stored;
    }
  } catch {
    // Fall back to an in-memory session ID.
  }
  sessionId = createId();
  try {
    await AsyncStorage.setItem(SESSION_ID_KEY, sessionId);
  } catch {
    // View events still work for the current session.
  }
  return sessionId;
}

export async function recordViewEvent(
  entityType: 'category' | 'brand' | 'product',
  entityId: number | string,
): Promise<void> {
  const normalizedId = String(entityId);
  if (!/^[1-9]\d{0,19}$/.test(normalizedId)) return;
  if (typeof fetch !== 'function') return;

  try {
    const [currentVisitorId, currentSessionId] = await Promise.all([getVisitorId(), getSessionId()]);
    await fetch(`${API_BASE_URL}/view-events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entityType,
        entityId: normalizedId,
        visitorId: currentVisitorId,
        sessionId: currentSessionId,
        pageUrl: '',
        referrerUrl: '',
        source: SOURCE,
      }),
    });
  } catch {
    // View tracking must never interrupt the shopping experience.
  }
}

export async function recordPresenceHeartbeat(): Promise<void> {
  if (typeof fetch !== 'function') return;
  try {
    const currentVisitorId = await getVisitorId();
    if (!currentVisitorId) return;
    await fetch(`${API_BASE_URL}/view-events/presence/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: currentVisitorId, source: SOURCE }),
    });
  } catch {
    // Presence tracking must never interrupt the shopping experience.
  }
}

export function PresenceTracker() {
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    let active = false;

    const stop = () => {
      active = false;
      if (interval) clearInterval(interval);
      interval = null;
    };

    const start = () => {
      if (active) return;
      active = true;
      void recordPresenceHeartbeat();
      interval = setInterval(() => {
        void recordPresenceHeartbeat();
      }, HEARTBEAT_INTERVAL_MS);
    };

    const appStateListener = AppState.addEventListener('change', (status) => {
      if (status === 'active') start();
      else stop();
    });

    if (AppState.currentState === 'active') start();

    return () => {
      stop();
      appStateListener.remove();
    };
  }, []);

  return null;
}