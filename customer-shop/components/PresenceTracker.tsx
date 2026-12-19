'use client';

import { useEffect } from 'react';
import { getPresenceHeartbeatIntervalMs, recordPresenceHeartbeat } from '@/lib/presence';

export default function PresenceTracker() {
  useEffect(() => {
    const heartbeat = () => recordPresenceHeartbeat();

    heartbeat();
    const intervalId = window.setInterval(heartbeat, getPresenceHeartbeatIntervalMs());
    document.addEventListener('visibilitychange', heartbeat);
    window.addEventListener('pageshow', heartbeat);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', heartbeat);
      window.removeEventListener('pageshow', heartbeat);
    };
  }, []);

  return null;
}