'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageSquare, RefreshCw, Send } from 'lucide-react';
import { crmApi, ChatConversation, ChatMessage } from '@/lib/crm-api';

type Props = { token: string };

const formatTime = (value: string | null) => value
  ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
  : 'Chưa có tin nhắn';

export default function ChatInbox({ token }: Props) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [customerTyping, setCustomerTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const isDrafting = Boolean(draft.trim());

  const latestToken = () => (typeof window !== 'undefined' && localStorage.getItem('crm_access_token')) || token;
  const refreshConversations = useCallback(async () => {
    try {
      const items = await crmApi.getChatConversations(latestToken());
      setConversations(items);
      setSelectedId((current) => current && items.some((item) => item.id === current) ? current : items[0]?.id || '');
      setError('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể tải hộp thư');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refreshConversations();
    const intervalId = window.setInterval(() => void refreshConversations(), 5000);
    return () => window.clearInterval(intervalId);
  }, [refreshConversations]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    let active = true;
    const refresh = async () => {
      try {
        const currentToken = latestToken();
        const items = await crmApi.getChatMessages(currentToken, selectedId);
        if (active) {
          setMessages(items);
          setError('');
          const lastCustomerMessage = [...items].reverse().find((message) => message.senderType === 'customer');
          if (lastCustomerMessage) {
            await crmApi.markChatConversationRead(currentToken, selectedId, lastCustomerMessage.id);
          }
        }
        const typing = await crmApi.getCustomerTyping(currentToken, selectedId);
        if (active) setCustomerTyping(typing.isTyping);
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Không thể tải tin nhắn');
      }
    };
    void refresh();
    const intervalId = window.setInterval(refresh, 4000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [selectedId, token]);

  useEffect(() => {
    if (!selectedId) return;
    const updateTyping = (isTyping: boolean) => crmApi
      .setAdminTyping(latestToken(), selectedId, isTyping)
      .catch((requestError) => setError(requestError instanceof Error ? requestError.message : 'Không thể cập nhật trạng thái soạn tin'));
    if (!isDrafting) {
      void updateTyping(false);
      return;
    }
    void updateTyping(true);
    const intervalId = window.setInterval(() => void updateTyping(true), 3000);
    return () => {
      window.clearInterval(intervalId);
      void updateTyping(false);
    };
  }, [selectedId, token, isDrafting]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!selectedId || !content || sending) return;
    setSending(true);
    setError('');
    try {
      await crmApi.sendChatMessage(latestToken(), selectedId, content);
      setDraft('');
      setMessages(await crmApi.getChatMessages(latestToken(), selectedId));
      await refreshConversations();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không gửi được tin nhắn');
    } finally {
      setSending(false);
    }
  };

  const selected = conversations.find((item) => item.id === selectedId);

  return (
    <section className="chat-inbox-page">
      <div className="chat-inbox-heading">
        <div>
          <p className="eyebrow">CHĂM SÓC KHÁCH HÀNG</p>
          <h1>Hộp thư hỗ trợ</h1>
          <p className="subtitle">Trò chuyện riêng với khách hàng trên website.</p>
        </div>
        <button type="button" className="chat-refresh-button" onClick={() => void refreshConversations()} aria-label="Làm mới hộp thư">
          <RefreshCw size={17} /> Làm mới
        </button>
      </div>
      {error && <p className="chat-inbox-error" role="alert">{error}</p>}
      <div className="chat-inbox">
        <aside className="chat-thread-list" aria-label="Danh sách cuộc trò chuyện">
          <div className="chat-thread-list-heading">
            <strong>Cuộc trò chuyện</strong>
            <span>{conversations.length}</span>
          </div>
          {loading && <p className="chat-inbox-empty">Đang tải hộp thư...</p>}
          {!loading && !conversations.length && <p className="chat-inbox-empty">Chưa có khách hàng nhắn tin.</p>}
          {conversations.map((conversation) => (
            <button
              type="button"
              key={conversation.id}
              onClick={() => setSelectedId(conversation.id)}
              className={`chat-thread ${selectedId === conversation.id ? 'selected' : ''}`}
            >
              <span className="chat-thread-avatar">{conversation.customerName.slice(0, 1).toUpperCase()}</span>
              <span className="chat-thread-copy">
                <span className="chat-thread-name">
                  <strong>{conversation.customerName}</strong>
                  {conversation.lastMessageSenderType === 'customer' && <b className="chat-thread-new">Chờ phản hồi</b>}
                </span>
                <small>{conversation.lastMessage || 'Bắt đầu trò chuyện'}</small>
                <time>{formatTime(conversation.lastMessageAt)}</time>
              </span>
            </button>
          ))}
        </aside>
        <div className="chat-thread-view">
          {selected ? (
            <>
              <header className="chat-thread-header">
                <span className="chat-thread-avatar">{selected.customerName.slice(0, 1).toUpperCase()}</span>
                <div>
                  <strong>{selected.customerName}</strong>
                  <small>{selected.userId ? `Tài khoản #${selected.userId}` : 'Khách chưa đăng nhập'}</small>
                  {customerTyping && <small className="chat-typing-indicator" aria-live="polite">{selected.customerName} đang soạn tin nhắn...</small>}
                </div>
              </header>
              <div className="chat-thread-messages" aria-live="polite">
                {messages.map((message) => (
                  <div key={message.id} className={`chat-message-row ${message.senderType === 'admin' ? 'from-admin' : ''}`}>
                    <div className="chat-message-bubble">
                      <p>{message.content}</p>
                      <time>{formatTime(message.createdAt)}</time>
                    </div>
                  </div>
                ))}
                {!messages.length && <p className="chat-inbox-empty">Chưa có tin nhắn. Gửi lời chào tới khách hàng.</p>}
              </div>
              <form className="chat-compose" onSubmit={send}>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={2000}
                  aria-label="Nội dung tin nhắn"
                  placeholder="Nhập nội dung trả lời..."
                />
                <button type="submit" className="primary-button" disabled={!draft.trim() || sending}>
                  <Send size={16} /> Gửi
                </button>
              </form>
            </>
          ) : (
            <div className="chat-inbox-placeholder">
              <span><MessageSquare size={24} /></span>
              <strong>Chọn một cuộc trò chuyện</strong>
              <p>Tin nhắn từ khách hàng sẽ xuất hiện tại đây.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
