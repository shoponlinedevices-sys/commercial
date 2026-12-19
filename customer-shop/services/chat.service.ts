const GATEWAY_URL = (process.env.NEXT_PUBLIC_GATEWAY_URL || "http://localhost:4000").replace(/\/+$/, "");

export type ChatConversation = {
  id: string;
  userId: string | null;
  customerName: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderType: "customer" | "admin";
  senderName: string;
  content: string;
  createdAt: string;
};

const CHAT_TOKEN_KEY = "customer_shop_chat_token";

function createChatToken(): string {
  if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getChatToken(): string {
  const savedToken = localStorage.getItem(CHAT_TOKEN_KEY);
  if (savedToken && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedToken)) {
    return savedToken;
  }
  const token = createChatToken();
  localStorage.setItem(CHAT_TOKEN_KEY, token);
  return token;
}

async function request<T>(
  path: string,
  visitorToken: string,
  body?: Record<string, string | boolean>,
): Promise<T> {
  const headers: Record<string, string> = { "X-Chat-Token": visitorToken };
  const accessToken = localStorage.getItem("customer-shop-token");
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body) headers["Content-Type"] = "application/json";

  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(data?.message || "Không thể kết nối với bộ phận hỗ trợ");
  }
  return data as T;
}

export const chatService = {
  getChatToken: getChatToken,
  getOrCreateConversation(visitorToken: string) {
    return request<ChatConversation>("/chat/conversations/current", visitorToken, {});
  },
  getMessages(visitorToken: string) {
    return request<ChatMessage[]>("/chat/conversations/current/messages", visitorToken);
  },
  sendMessage(visitorToken: string, content: string) {
    return request<ChatMessage>("/chat/conversations/current/messages", visitorToken, { content });
  },
  getAdminTyping(visitorToken: string) {
    return request<{ isTyping: boolean }>("/chat/conversations/current/typing", visitorToken);
  },
  setCustomerTyping(visitorToken: string, isTyping: boolean) {
    return request<{ success: boolean }>("/chat/conversations/current/typing", visitorToken, { isTyping });
  },
};
