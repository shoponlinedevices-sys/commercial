import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChatConversation, ChatMessage, crmApi, loadSession } from './api';

export default function ChatInbox({ token, initialConversationId }: { token: string; initialConversationId?: string | null }) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [customerTyping, setCustomerTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const isDrafting = Boolean(draft.trim());
  const activeToken = useCallback(async () => (await loadSession())?.token || token, [token]);

  useEffect(() => {
    if (initialConversationId) setSelectedId(initialConversationId);
  }, [initialConversationId]);

  const refreshConversations = useCallback(async () => {
    try {
      const items = await crmApi.getChatConversations(await activeToken());
      setConversations(items);
      setSelectedId((current) => current && items.some((item) => item.id === current) ? current : items[0]?.id || '');
      setError('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể tải hộp thư');
    } finally {
      setLoading(false);
    }
  }, [activeToken]);

  useEffect(() => {
    void refreshConversations();
    const intervalId = setInterval(() => void refreshConversations(), 5000);
    return () => clearInterval(intervalId);
  }, [refreshConversations]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    let active = true;
    const refresh = async () => {
      try {
        const currentToken = await activeToken();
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
    const intervalId = setInterval(refresh, 4000);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [selectedId, activeToken]);

  useEffect(() => {
    if (!selectedId) return;
    const updateTyping = async (isTyping: boolean) => {
      try {
        await crmApi.setAdminTyping(await activeToken(), selectedId, isTyping);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Không thể cập nhật trạng thái soạn tin');
      }
    };
    if (!isDrafting) {
      void updateTyping(false);
      return;
    }
    void updateTyping(true);
    const intervalId = setInterval(() => void updateTyping(true), 3000);
    return () => {
      clearInterval(intervalId);
      void updateTyping(false);
    };
  }, [selectedId, activeToken, isDrafting]);

  const send = async () => {
    const content = draft.trim();
    if (!selectedId || !content || sending) return;
    setSending(true);
    setError('');
    try {
      await crmApi.sendChatMessage(await activeToken(), selectedId, content);
      setDraft('');
      setMessages(await crmApi.getChatMessages(await activeToken(), selectedId));
      await refreshConversations();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không gửi được tin nhắn');
    } finally {
      setSending(false);
    }
  };

  const selected = conversations.find((item) => item.id === selectedId);

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.headingIcon}><Ionicons name="chatbubbles-outline" size={22} color="#167a62" /></View>
        <View style={styles.flex}>
          <Text style={styles.title}>Hộp thư hỗ trợ</Text>
          <Text style={styles.subtitle}>Trò chuyện với khách hàng trên website</Text>
        </View>
        <Pressable onPress={() => void refreshConversations()} accessibilityLabel="Làm mới hộp thư" style={styles.refresh}>
          <Ionicons name="refresh-outline" size={20} color="#167a62" />
        </Pressable>
      </View>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      <View style={styles.card}>
        <View style={styles.listHeading}>
          <Text style={styles.sectionTitle}>Cuộc trò chuyện</Text>
          <Text style={styles.count}>{conversations.length}</Text>
        </View>
        {loading ? <ActivityIndicator color="#167a62" style={styles.loader} /> : null}
        {!loading && !conversations.length ? <Text style={styles.empty}>Chưa có khách hàng nhắn tin.</Text> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.conversationList}>
          {conversations.map((conversation) => (
            <Pressable
              key={conversation.id}
              onPress={() => setSelectedId(conversation.id)}
              style={[styles.conversation, selectedId === conversation.id && styles.conversationSelected]}
            >
              <View style={styles.avatar}><Text style={styles.avatarText}>{conversation.customerName.slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.flex}>
                <View style={styles.conversationTitle}>
                  <Text numberOfLines={1} style={styles.conversationName}>{conversation.customerName}</Text>
                  {conversation.lastMessageSenderType === 'customer' ? <Text style={styles.newMessageBadge}>Chờ trả lời</Text> : null}
                </View>
                <Text numberOfLines={1} style={styles.conversationPreview}>{conversation.lastMessage || 'Bắt đầu trò chuyện'}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {selected ? (
        <View style={styles.messageCard}>
          <View style={styles.messageHeader}>
            <View style={styles.flex}>
              <Text style={styles.sectionTitle}>{selected.customerName}</Text>
              <Text style={styles.subtitle}>{selected.userId ? `Tài khoản #${selected.userId}` : 'Khách chưa đăng nhập'}</Text>
              {customerTyping ? <Text style={styles.typingIndicator} accessibilityLiveRegion="polite">{selected.customerName} đang soạn tin nhắn...</Text> : null}
            </View>
            <Ionicons name="ellipse" size={9} color="#43a77a" />
            <Text style={styles.onlineLabel}>Đang hỗ trợ</Text>
          </View>
          <ScrollView style={styles.messages} contentContainerStyle={styles.messagesContent}>
            {messages.map((message) => (
              <View key={message.id} style={[styles.messageRow, message.senderType === 'admin' && styles.messageRowAdmin]}>
                <View style={[styles.bubble, message.senderType === 'admin' && styles.bubbleAdmin]}>
                  <Text style={[styles.messageText, message.senderType === 'admin' && styles.messageTextAdmin]}>{message.content}</Text>
                  <Text style={[styles.messageTime, message.senderType === 'admin' && styles.messageTimeAdmin]}>
                    {new Date(message.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>
            ))}
            {!messages.length ? <Text style={styles.empty}>Chưa có tin nhắn. Gửi lời chào tới khách hàng.</Text> : null}
          </ScrollView>
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              maxLength={2000}
              multiline
              placeholder="Nhập nội dung trả lời..."
              placeholderTextColor="#9aaca6"
              style={styles.input}
            />
            <Pressable onPress={() => void send()} disabled={!draft.trim() || sending} accessibilityLabel="Gửi tin nhắn" style={[styles.sendButton, (!draft.trim() || sending) && styles.disabled]}>
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Ionicons name="chatbubble-ellipses-outline" size={34} color="#83a899" />
          <Text style={styles.emptyTitle}>Chọn cuộc trò chuyện</Text>
          <Text style={styles.empty}>Tin nhắn từ khách hàng sẽ hiển thị tại đây.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  headingIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7f4ed' },
  title: { color: '#193e34', fontSize: 20, fontWeight: '800' },
  subtitle: { color: '#82938d', fontSize: 11, marginTop: 3 },
  refresh: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef7f3' },
  error: { color: '#a6423c', fontSize: 12, lineHeight: 18 },
  card: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#e8eeeb', backgroundColor: '#fff' },
  listHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { color: '#193e34', fontSize: 15, fontWeight: '800' },
  count: { overflow: 'hidden', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, color: '#167a62', backgroundColor: '#e7f4ed', fontSize: 10, fontWeight: '700' },
  loader: { marginVertical: 8 },
  empty: { paddingVertical: 12, color: '#82938d', fontSize: 11, lineHeight: 17, textAlign: 'center' },
  conversationList: { gap: 8, paddingVertical: 2 },
  conversation: { flexDirection: 'row', alignItems: 'center', gap: 8, width: 210, padding: 9, borderWidth: 1, borderColor: '#e8eeeb', borderRadius: 12, backgroundColor: '#fbfdfc' },
  conversationSelected: { borderColor: '#9ccbb5', backgroundColor: '#eaf5ee' },
  avatar: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#dceee5' },
  avatarText: { color: '#167a62', fontSize: 12, fontWeight: '800' },
  conversationName: { color: '#30463e', fontSize: 11, fontWeight: '700' },
  conversationTitle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  newMessageBadge: { color: '#b24646', fontSize: 8, fontWeight: '800' },
  conversationPreview: { color: '#899891', fontSize: 9, marginTop: 3 },
  messageCard: { overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderColor: '#e8eeeb', backgroundColor: '#fff' },
  messageHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#e3ece7' },
  onlineLabel: { color: '#6f847b', fontSize: 9 },
  messages: { maxHeight: 330, minHeight: 180, backgroundColor: '#f8fbf9' },
  messagesContent: { gap: 10, padding: 12 },
  messageRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  messageRowAdmin: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '85%', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 14, borderBottomLeftRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e8eeeb' },
  bubbleAdmin: { borderColor: '#d6eadd', borderBottomLeftRadius: 14, borderBottomRightRadius: 4, backgroundColor: '#eaf5ee' },
  messageText: { color: '#33433e', fontSize: 12, lineHeight: 18 },
  messageTextAdmin: { color: '#245340' },
  messageTime: { marginTop: 4, color: '#98a49f', fontSize: 8, textAlign: 'right' },
  messageTimeAdmin: { color: '#789284' },
  typingIndicator: { color: '#82938d', fontSize: 10, fontStyle: 'italic', paddingHorizontal: 2 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#e3ece7' },
  input: { flex: 1, minHeight: 42, maxHeight: 90, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#dfe9e4', borderRadius: 12, color: '#183d32', backgroundColor: '#fbfdfc', fontSize: 12 },
  sendButton: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#167a62' },
  disabled: { opacity: 0.5 },
  emptyCard: { minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#e8eeeb', borderRadius: 16, backgroundColor: '#fff' },
  emptyTitle: { color: '#465852', fontSize: 13, fontWeight: '700' },
});
