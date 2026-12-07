'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { chatService, ChatMessage } from '@/services/chat.service';

const formatTime = (value: string) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export default function ChatWidget() {
  const { isAuthenticated, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [visitorToken, setVisitorToken] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setVisitorToken(chatService.getChatToken());
  }, []);

  const refreshMessages = useCallback(async (token: string) => {
    setMessages(await chatService.getMessages(token));
    setError('');
  }, []);

  useEffect(() => {
    if (!open || !visitorToken) return;
    let active = true;
    const refresh = async () => {
      try {
        await refreshMessages(visitorToken);
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Không thể tải tin nhắn');
      }
    };
    const initialize = async () => {
      try {
        await chatService.getOrCreateConversation(visitorToken);
        await refresh();
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Không thể mở cuộc trò chuyện');
      }
    };
    void initialize();
    const intervalId = window.setInterval(refresh, 4000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [open, visitorToken, user?.id, refreshMessages]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!visitorToken || !content || sending) return;
    setSending(true);
    setError('');
    try {
      await chatService.sendMessage(visitorToken, content);
      setDraft('');
      await refreshMessages(visitorToken);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không gửi được tin nhắn');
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
              <p className="text-xs opacity-85">Chúng tôi sẵn sàng giúp bạn</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat" className="rounded-full p-1 hover:bg-white/15">
              <X size={19} />
            </button>
          </header>
          {!isAuthenticated && (
            <p className="border-b bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-900">
              Bạn có thể trò chuyện ngay mà không cần đăng nhập. <a href="/login" className="font-semibold underline">Đăng nhập</a> giúp chúng tôi xác thực danh tính và hỗ trợ bạn tốt hơn.
            </p>
          )}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.senderType === 'customer' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderType === 'customer' ? 'bg-primary text-primary-foreground' : 'border bg-white text-slate-800'}`}>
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
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Đóng chat' : 'Mở chat hỗ trợ'}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
      >
        {open ? <X size={23} /> : <MessageCircle size={24} />}
      </button>
    </div>
  );
}
