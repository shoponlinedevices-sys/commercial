import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NotificationProvider } from '../../infrastructure/grpc/providers/notification.provider';

export interface ChatUser {
  id?: number | string;
  username?: string;
  role?: string;
}

interface ConversationRow {
  id: number | string;
  userId: number | string | null;
  customerName: string | null;
  lastMessage: string | null;
  lastMessageSenderType?: 'customer' | 'admin' | null;
  unreadCount?: number | string | null;
  lastMessageAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface MessageRow {
  id: number | string;
  conversationId: number | string;
  senderType: 'customer' | 'admin';
  senderName: string;
  content: string;
  createdAt: Date | string;
}

@Injectable()
export class ChatService implements OnModuleInit {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @Inject('DATA_SOURCE') private readonly dataSource: DataSource,
    private readonly notificationProvider: NotificationProvider,
  ) {}

  async onModuleInit() {
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS tbl_chat_conversations (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        visitor_token CHAR(36) NOT NULL,
        user_id BIGINT UNSIGNED NULL,
        customer_name VARCHAR(120) NOT NULL DEFAULT 'Khách vãng lai',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_chat_visitor_token (visitor_token),
        KEY idx_chat_user_updated (user_id, updated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS tbl_chat_messages (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        conversation_id BIGINT UNSIGNED NOT NULL,
        sender_type ENUM('customer', 'admin') NOT NULL,
        sender_user_id BIGINT UNSIGNED NULL,
        sender_name VARCHAR(120) NOT NULL,
        content VARCHAR(2000) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_chat_messages_conversation (conversation_id, id),
        CONSTRAINT fk_chat_message_conversation
          FOREIGN KEY (conversation_id) REFERENCES tbl_chat_conversations(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS tbl_chat_typing (
        conversation_id BIGINT UNSIGNED NOT NULL,
        sender_type ENUM('customer', 'admin') NOT NULL,
        is_typing TINYINT(1) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (conversation_id, sender_type),
        CONSTRAINT fk_chat_typing_conversation
          FOREIGN KEY (conversation_id) REFERENCES tbl_chat_conversations(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS tbl_chat_reads (
        conversation_id BIGINT UNSIGNED NOT NULL,
        admin_user_id BIGINT UNSIGNED NOT NULL,
        last_read_message_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (conversation_id, admin_user_id),
        KEY idx_chat_reads_admin (admin_user_id, conversation_id),
        CONSTRAINT fk_chat_read_conversation
          FOREIGN KEY (conversation_id) REFERENCES tbl_chat_conversations(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  async getOrCreateConversation(visitorToken: string, user?: ChatUser) {
    this.validateVisitorToken(visitorToken);
    const userId = this.userId(user);
    const customerName = this.customerName(user);

    await this.dataSource.query(
      `INSERT INTO tbl_chat_conversations (visitor_token, user_id, customer_name)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE visitor_token = VALUES(visitor_token)`,
      [visitorToken, userId, customerName],
    );

    let conversation = await this.findByVisitorToken(visitorToken);
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc trò chuyện');
    }
    conversation = await this.bindUser(conversation, user);
    return this.toConversation(conversation);
  }

  async listConversations(user?: ChatUser) {
    const adminId = this.userId(user);
    if (user?.role !== 'admin' || adminId === null) {
      throw new ForbiddenException('Administrator access is required');
    }
    const rows = await this.dataSource.query(
      `SELECT
         c.id,
         c.user_id AS userId,
         c.customer_name AS customerName,
         (SELECT m.content FROM tbl_chat_messages m
          WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastMessage,
         (SELECT m.created_at FROM tbl_chat_messages m
          WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastMessageAt,
         (SELECT m.sender_type FROM tbl_chat_messages m
          WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastMessageSenderType,
         (SELECT COUNT(*) FROM tbl_chat_messages m
          LEFT JOIN tbl_chat_reads r
            ON r.conversation_id = c.id AND r.admin_user_id = ?
          WHERE m.conversation_id = c.id
            AND m.sender_type = 'customer'
            AND m.id > COALESCE(
              r.last_read_message_id,
              (SELECT MAX(a.id) FROM tbl_chat_messages a
               WHERE a.conversation_id = c.id AND a.sender_type = 'admin'),
              0
            )) AS unreadCount,
         c.created_at AS createdAt,
         c.updated_at AS updatedAt
       FROM tbl_chat_conversations c
       ORDER BY c.updated_at DESC, c.id DESC
       LIMIT 200`,
      [adminId],
    ) as ConversationRow[];
    return rows.map((row) => this.toConversation(row));
  }

  async listMessages(conversationId: string, user?: ChatUser, visitorToken?: string) {
    const conversation = await this.getAccessibleConversation(conversationId, user, visitorToken);
    const rows = await this.dataSource.query(
      `SELECT id, conversation_id AS conversationId, sender_type AS senderType,
              sender_name AS senderName, content, created_at AS createdAt
       FROM tbl_chat_messages
       WHERE conversation_id = ?
       ORDER BY id DESC
       LIMIT 100`,
      [conversation.id],
    ) as MessageRow[];
    return rows.reverse().map((row) => this.toMessage(row));
  }

  async sendCustomerMessage(
    visitorToken: string,
    content: string,
    user?: ChatUser,
  ) {
    this.validateVisitorToken(visitorToken);
    const conversation = await this.findByVisitorToken(visitorToken);
    if (!conversation) {
      throw new NotFoundException('Cuộc trò chuyện chưa được khởi tạo');
    }
    await this.assertConversationOwner(conversation, user);
    const boundConversation = await this.bindUser(conversation, user);
    return this.insertMessage(
      boundConversation.id,
      'customer',
      this.userId(user),
      this.customerName(user),
      content,
    );
  }

  async sendAdminMessage(conversationId: string, user: ChatUser | undefined, content: string) {
    const id = this.validateConversationId(conversationId);
    const [conversation] = await this.dataSource.query(
      'SELECT id FROM tbl_chat_conversations WHERE id = ? LIMIT 1',
      [id],
    );
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc trò chuyện');
    }
    return this.insertMessage(
      id,
      'admin',
      this.userId(user),
      this.customerName(user),
      content,
    );
  }

  async markConversationRead(conversationId: string, user: ChatUser | undefined, lastReadMessageId: string) {
    const adminId = this.userId(user);
    if (user?.role !== 'admin' || adminId === null) {
      throw new ForbiddenException('Administrator access is required');
    }
    const id = this.validateConversationId(conversationId);
    const messageId = this.validateMessageId(lastReadMessageId);
    const [message] = await this.dataSource.query(
      `SELECT id FROM tbl_chat_messages
       WHERE id = ? AND conversation_id = ? AND sender_type = 'customer'
       LIMIT 1`,
      [messageId, id],
    );
    if (!message) {
      throw new NotFoundException('Không tìm thấy tin nhắn khách hàng');
    }
    await this.dataSource.query(
      `INSERT INTO tbl_chat_reads (conversation_id, admin_user_id, last_read_message_id)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         updated_at = IF(last_read_message_id < VALUES(last_read_message_id), CURRENT_TIMESTAMP, updated_at),
         last_read_message_id = GREATEST(last_read_message_id, VALUES(last_read_message_id))`,
      [id, adminId, messageId],
    );
    return { success: true };
  }

  async setTypingStatus(
    conversationId: string,
    senderType: 'customer' | 'admin',
    isTyping: boolean,
  ) {
    const id = this.validateConversationId(conversationId);
    const [conversation] = await this.dataSource.query(
      'SELECT id FROM tbl_chat_conversations WHERE id = ? LIMIT 1',
      [id],
    );
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc trò chuyện');
    }
    await this.dataSource.query(
      `INSERT INTO tbl_chat_typing (conversation_id, sender_type, is_typing)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE is_typing = VALUES(is_typing), updated_at = CURRENT_TIMESTAMP`,
      [id, senderType, isTyping ? 1 : 0],
    );
    return { success: true };
  }

  async getTypingStatus(conversationId: string, senderType: 'customer' | 'admin') {
    const id = this.validateConversationId(conversationId);
    const [row] = await this.dataSource.query(
      `SELECT IF(is_typing = 1 AND updated_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 10 SECOND), 1, 0) AS isTyping
       FROM tbl_chat_typing
       WHERE conversation_id = ? AND sender_type = ?
       LIMIT 1`,
      [id, senderType],
    ) as Array<{ isTyping: number | string }>;
    return { isTyping: Number(row?.isTyping || 0) === 1 };
  }

  private async getAccessibleConversation(
    conversationId: string,
    user?: ChatUser,
    visitorToken?: string,
  ): Promise<ConversationRow> {
    const id = this.validateConversationId(conversationId);
    const [conversation] = await this.dataSource.query(
      `SELECT id, user_id AS userId, customer_name AS customerName,
              NULL AS lastMessage, NULL AS lastMessageAt,
              created_at AS createdAt, updated_at AS updatedAt
       FROM tbl_chat_conversations WHERE id = ? LIMIT 1`,
      [id],
    ) as ConversationRow[];
    if (!conversation) {
      throw new NotFoundException('Không tìm thấy cuộc trò chuyện');
    }

    if (user?.role === 'admin') return conversation;
    this.validateVisitorToken(visitorToken || '');
    const [access] = await this.dataSource.query(
      `SELECT id FROM tbl_chat_conversations
       WHERE id = ? AND visitor_token = ? LIMIT 1`,
      [id, visitorToken],
    );
    if (!access) {
      throw new ForbiddenException('Bạn không có quyền truy cập cuộc trò chuyện này');
    }
    await this.assertConversationOwner(conversation, user);
    return conversation;
  }

  private async findByVisitorToken(visitorToken: string): Promise<ConversationRow | null> {
    const [conversation] = await this.dataSource.query(
      `SELECT id, user_id AS userId, customer_name AS customerName,
              NULL AS lastMessage, NULL AS lastMessageAt,
              created_at AS createdAt, updated_at AS updatedAt
       FROM tbl_chat_conversations WHERE visitor_token = ? LIMIT 1`,
      [visitorToken],
    ) as ConversationRow[];
    return conversation || null;
  }

  private async bindUser(conversation: ConversationRow, user?: ChatUser): Promise<ConversationRow> {
    const userId = this.userId(user);
    if (userId === null) return conversation;
    if (conversation.userId !== null && String(conversation.userId) !== String(userId)) {
      throw new ForbiddenException('Cuộc trò chuyện thuộc về tài khoản khác');
    }
    if (conversation.userId === null) {
      await this.dataSource.query(
        'UPDATE tbl_chat_conversations SET user_id = ?, customer_name = ? WHERE id = ? AND user_id IS NULL',
        [userId, this.customerName(user), conversation.id],
      );
      return { ...conversation, userId, customerName: this.customerName(user) };
    }
    return conversation;
  }

  private async assertConversationOwner(conversation: ConversationRow, user?: ChatUser) {
    const userId = this.userId(user);
    if (conversation.userId !== null && userId !== null && String(conversation.userId) !== String(userId)) {
      throw new ForbiddenException('Cuộc trò chuyện thuộc về tài khoản khác');
    }
  }

  private async insertMessage(
    conversationId: number | string,
    senderType: 'customer' | 'admin',
    senderUserId: number | null,
    senderName: string,
    rawContent: string,
  ) {
    const content = typeof rawContent === 'string' ? rawContent.trim() : '';
    if (!content || content.length > 2000) {
      throw new BadRequestException('Tin nhắn phải có từ 1 đến 2000 ký tự');
    }
    const result = await this.dataSource.query(
      `INSERT INTO tbl_chat_messages
         (conversation_id, sender_type, sender_user_id, sender_name, content)
       VALUES (?, ?, ?, ?, ?)`,
      [conversationId, senderType, senderUserId, senderName, content],
    );
    const [message] = await this.dataSource.query(
      `SELECT id, conversation_id AS conversationId, sender_type AS senderType,
              sender_name AS senderName, content, created_at AS createdAt
       FROM tbl_chat_messages WHERE id = ? LIMIT 1`,
      [result.insertId],
    ) as MessageRow[];
    await this.dataSource.query(
      'UPDATE tbl_chat_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [conversationId],
    );
    await this.dataSource.query(
      'UPDATE tbl_chat_typing SET is_typing = 0, updated_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND sender_type = ?',
      [conversationId, senderType],
    );
    const savedMessage = this.toMessage(message);
    if (senderType === 'customer') {
      try {
        const result = await this.notificationProvider.sendCrmChatMessage({
          conversationId: String(conversationId),
          senderName,
          preview: content.slice(0, 180),
        });
        if (!result.success) {
          this.logger.warn(`Push notification was not sent for chat conversation ${conversationId}`);
        }
      } catch (error) {
        this.logger.error(
          `Failed to send push notification for chat conversation ${conversationId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
    return savedMessage;
  }

  private toConversation(row: ConversationRow) {
    return {
      id: String(row.id),
      userId: row.userId === null ? null : String(row.userId),
      customerName: row.customerName || 'Khách vãng lai',
      lastMessage: row.lastMessage,
      lastMessageSenderType: row.lastMessageSenderType || null,
      unreadCount: Number(row.unreadCount || 0),
      lastMessageAt: row.lastMessageAt ? this.toIsoDate(row.lastMessageAt) : null,
      createdAt: this.toIsoDate(row.createdAt),
      updatedAt: this.toIsoDate(row.updatedAt),
    };
  }

  private toMessage(row: MessageRow) {
    if (!row) {
      throw new Error('Chat message was not returned after insert');
    }
    return {
      id: String(row.id),
      conversationId: String(row.conversationId),
      senderType: row.senderType,
      senderName: row.senderName,
      content: row.content,
      createdAt: this.toIsoDate(row.createdAt),
    };
  }

  private toIsoDate(value: Date | string): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new Error('Database returned an invalid chat timestamp');
    }
    return date.toISOString();
  }

  private userId(user?: ChatUser): number | null {
    if (user?.id === undefined || user.id === null) return null;
    const id = Number(user.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new ForbiddenException('Invalid user identity');
    }
    return id;
  }

  private customerName(user?: ChatUser): string {
    const name = typeof user?.username === 'string' ? user.username.trim().slice(0, 120) : '';
    return name || 'Khách vãng lai';
  }

  private validateVisitorToken(value: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      throw new BadRequestException('Mã phiên chat không hợp lệ');
    }
  }

  private validateConversationId(value: string): number {
    if (!/^[1-9]\d{0,19}$/.test(value)) {
      throw new BadRequestException('Mã cuộc trò chuyện không hợp lệ');
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id)) {
      throw new BadRequestException('Mã cuộc trò chuyện không hợp lệ');
    }
    return id;
  }

  private validateMessageId(value: string): number {
    if (!/^[1-9]\d{0,19}$/.test(value)) {
      throw new BadRequestException('Mã tin nhắn không hợp lệ');
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id)) {
      throw new BadRequestException('Mã tin nhắn không hợp lệ');
    }
    return id;
  }
}
