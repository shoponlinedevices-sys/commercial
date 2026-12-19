'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { chatService, type ChatMessage } from "@/services/chat.service";

const formatTime = (value: string) => new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const isMessageAfter = (messageId: string, previousId: string) =>
  messageId.length > previousId.length || (messageId.length === previousId.length && messageId > previousId);

const MessageCircleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8.4z" />
  </svg>
);

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.2 1.4l4.4 2.2-2.2 4.4-4.4-2.2z" />
  </svg>
);

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [chatStarted, setChatStarted] = useState(false);
  const [visitorToken, setVisitorToken] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [adminTyping, setAdminTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const openRef = useRef(open);
  const knownMessageIds = useRef(new Set<string>());
  const initializedMessages = useRef(false);
  const conversationInitialized = useRef(false);
  const isDrafting = Boolean(draft.trim());
  const shouldPoll = open || chatStarted;

  useEffect(() => {
    setVisitorToken(chatService.getChatToken());
    setChatStarted(localStorage.getItem("customer_shop_chat_started") === "true");
  }, []);

  useEffect(() => {
    if (open || sessionStorage.getItem("customer_shop_chat_prompt_seen") === "true") {
      setShowPrompt(false);
      return;
    }
    let dismissTimer: number | undefined;
    const showTimer = window.setTimeout(() => {
      setShowPrompt(true);
      dismissTimer = window.setTimeout(() => {
        setShowPrompt(false);
        sessionStorage.setItem("customer_shop_chat_prompt_seen", "true");
      }, 15000);
    }, 1800);
    return () => {
      window.clearTimeout(showTimer);
      if (dismissTimer !== undefined) window.clearTimeout(dismissTimer);
    };
  }, [open]);

  useEffect(() => {
    conversationInitialized.current = false;
    initializedMessages.current = false;
    knownMessageIds.current.clear();
  }, [visitorToken]);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnreadCount(0);
  }, [open]);

  const refreshMessages = useCallback(async (token: string) => {
    const nextMessages = await chatService.getMessages(token);
    const adminMessages = nextMessages.filter((message) => message.senderType === "admin");
    const latestAdminMessageId = adminMessages[adminMessages.length - 1]?.id;
    const lastSeenKey = `customer_shop_chat_last_seen_admin_${token}`;
    if (initializedMessages.current) {
      const newIncoming = adminMessages.filter((message) => !knownMessageIds.current.has(message.id));
      if (!openRef.current && newIncoming.length) {
        setUnreadCount((count) => count + newIncoming.length);
      }
    } else {
      const lastSeenId = localStorage.getItem(lastSeenKey);
      if (!openRef.current && lastSeenId) {
        const unreadMessages = adminMessages.filter((message) => isMessageAfter(message.id, lastSeenId));
        if (unreadMessages.length) setUnreadCount(unreadMessages.length);
      }
      initializedMessages.current = true;
    }
    if (latestAdminMessageId && (openRef.current || !localStorage.getItem(lastSeenKey))) {
      localStorage.setItem(lastSeenKey, latestAdminMessageId);
    }
    nextMessages.forEach((message) => knownMessageIds.current.add(message.id));
    setMessages(nextMessages);
    setError("");
  }, []);

  useEffect(() => {
    if (!shouldPoll || !visitorToken) return;
    let active = true;
    const refresh = async () => {
      try {
        if (!conversationInitialized.current) {
          await chatService.getOrCreateConversation(visitorToken);
          conversationInitialized.current = true;
        }
        await refreshMessages(visitorToken);
        if (openRef.current) {
          const typing = await chatService.getAdminTyping(visitorToken);
          if (active) setAdminTyping(typing.isTyping);
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "Không thể tải tin nhắn");
      }
    };
    void refresh();
    const intervalId = window.setInterval(refresh, 3000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [shouldPoll, visitorToken, refreshMessages]);

  useEffect(() => {
    if (!open || !visitorToken || !isDrafting) return;
    const updateTyping = () => chatService
      .setCustomerTyping(visitorToken, true)
      .catch((requestError) => setError(requestError instanceof Error ? requestError.message : "Không thể cập nhật trạng thái soạn tin"));
    void updateTyping();
    const intervalId = window.setInterval(updateTyping, 3000);
    return () => {
      window.clearInterval(intervalId);
      void chatService.setCustomerTyping(visitorToken, false).catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Không thể cập nhật trạng thái soạn tin");
      });
    };
  }, [open, visitorToken, isDrafting]);

  const isAuthenticated = typeof window !== "undefined" && Boolean(localStorage.getItem("customer-shop-token"));

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!visitorToken || !content || sending) return;
    setSending(true);
    setError("");
    try {
      await chatService.sendMessage(visitorToken, content);
      setDraft("");
      await refreshMessages(visitorToken);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không gửi được tin nhắn");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[60] sm:bottom-6 sm:right-6">
      {open && (
        <section className="mb-3 flex h-[min(34rem,calc(100dvh-6rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl" aria-label="Trò chuyện với hỗ trợ">
          <header className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <h2 className="font-semibold">Hỗ trợ khách hàng</h2>
              <p className="text-xs opacity-85" aria-live="polite">
                {adminTyping ? "Nhân viên hỗ trợ đang soạn tin nhắn..." : "Chúng tôi sẵn sàng giúp bạn"}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat" className="rounded-full p-1 hover:bg-white/15">
              <CloseIcon />
            </button>
          </header>
          {!isAuthenticated && (
            <p className="border-b bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-900">
              Bạn có thể trò chuyện ngay mà không cần đăng nhập. Đăng nhập giúp chúng tôi xác thực danh tính và hỗ trợ bạn tốt hơn.
            </p>
          )}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.senderType === "customer" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderType === "customer" ? "bg-primary text-primary-foreground" : "border bg-white text-slate-800"}`}>
                  <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  <time className="mt-1 block text-right text-[10px] opacity-70">{formatTime(message.createdAt)}</time>
                </div>
              </div>
            ))}
            {!messages.length && !error && <p className="py-8 text-center text-sm text-slate-500">Hãy gửi lời nhắn, nhân viên hỗ trợ sẽ phản hồi tại đây.</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
          </div>
          <form onSubmit={send} className="flex gap-2 border-t p-3">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={2000}
              aria-label="Nội dung tin nhắn"
              placeholder="Nhập tin nhắn..."
              className="min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none focus:border-primary"
            />
            <button type="submit" disabled={!draft.trim() || sending} aria-label="Gửi tin nhắn" className="rounded-xl bg-primary p-3 text-primary-foreground disabled:opacity-50">
              <SendIcon />
            </button>
          </form>
        </section>
      )}
      {showPrompt && !open && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-1/2 right-16 w-max max-w-[calc(100vw-6rem)] translate-y-1/2 rounded-xl border border-primary/30 bg-gradient-to-br from-white to-violet-50 px-3 py-2.5 text-xs text-slate-900 shadow-xl shadow-primary/20 ring-1 ring-primary/10"
        >
          <div className="flex items-center gap-1.5">
            <MessageCircleIcon />
            <p className="font-bold text-primary">Bạn cần hỏi gì à?</p>
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-600">Chat với tôi nhé!</p>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => {
          const next = !value;
          if (next) {
            setShowPrompt(false);
            sessionStorage.setItem("customer_shop_chat_prompt_seen", "true");
            setChatStarted(true);
            localStorage.setItem("customer_shop_chat_started", "true");
            const adminMessages = messages.filter((message) => message.senderType === "admin");
            const latestAdminMessageId = adminMessages[adminMessages.length - 1]?.id;
            if (visitorToken && latestAdminMessageId) {
              localStorage.setItem(`customer_shop_chat_last_seen_admin_${visitorToken}`, latestAdminMessageId);
            }
            setUnreadCount(0);
          }
          return next;
        })}
        aria-label={open ? "Đóng chat" : "Mở chat hỗ trợ"}
        className="relative ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
      >
        {showPrompt && !open && <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" aria-hidden="true" />}
        <span className="relative">
          {open ? <CloseIcon /> : <MessageCircleIcon />}
        </span>
        {!open && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white" aria-label={`${unreadCount} tin nhắn chưa đọc`}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
