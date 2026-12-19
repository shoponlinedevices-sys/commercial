const GATEWAY_URL = (process.env.NEXT_PUBLIC_GATEWAY_URL || "http://localhost:4000").replace(/\/+$/, "");
const VISITOR_ID_KEY = "customer_shop_presence_visitor_id";
const SESSION_ID_KEY = "customer_shop_view_session_id";
const SOURCE = "shop";
const HEARTBEAT_INTERVAL_MS = 30_000;

let fallbackVisitorId: string | null = null;

function createVisitorId(): string {
  if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const id = createVisitorId();
    window.localStorage.setItem(VISITOR_ID_KEY, id);
    return id;
  } catch {
    if (!fallbackVisitorId) fallbackVisitorId = createVisitorId();
    return fallbackVisitorId;
  }
}

function safePageUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`.slice(0, 1000);
  } catch {
    return "";
  }
}

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const id = createVisitorId();
    window.sessionStorage.setItem(SESSION_ID_KEY, id);
    return id;
  } catch {
    return createVisitorId();
  }
}

export function recordViewEvent(entityType: "category" | "brand" | "product", entityId: number | string): void {
  if (typeof window === "undefined") return;
  const normalizedId = String(entityId);
  if (!/^[1-9]\d{0,19}$/.test(normalizedId)) return;

  void fetch(`${GATEWAY_URL}/view-events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entityType,
      entityId: normalizedId,
      visitorId: getVisitorId(),
      sessionId: getSessionId(),
      pageUrl: safePageUrl(window.location.href),
      referrerUrl: safePageUrl(document.referrer),
      source: SOURCE,
    }),
    keepalive: true,
    cache: "no-store",
  }).catch(() => {
    // View tracking must never interrupt the shopping experience.
  });
}

export function recordPresenceHeartbeat(): void {
  if (typeof window === "undefined") return;
  if (document.visibilityState !== "visible") return;

  const visitorId = getVisitorId();
  if (!visitorId) return;

  void fetch(`${GATEWAY_URL}/view-events/presence/heartbeat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitorId, source: SOURCE }),
    keepalive: true,
    cache: "no-store",
  }).catch(() => {
    // Presence tracking must never interrupt the shopping experience.
  });
}

export function getPresenceHeartbeatIntervalMs(): number {
  return HEARTBEAT_INTERVAL_MS;
}