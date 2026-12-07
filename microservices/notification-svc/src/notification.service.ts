import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { NotificationEntity } from './notification.entity';
import { NotificationDeviceEntity } from './notification-device.entity';
import admin from './firebase.config';

@Injectable()
export class NotificationService {
  constructor(
    @Inject('DATA_SOURCE')
    private readonly dataSource: DataSource,
  ) {}

  private get notificationRepository() {
    return this.dataSource.getRepository(NotificationEntity);
  }

  private get notificationDeviceRepository() {
    return this.dataSource.getRepository(NotificationDeviceEntity);
  }

  async registerDevice(userId: string, pushToken: string) {
    await this.notificationDeviceRepository.upsert(
      { userId, pushToken },
      ['pushToken'],
    );
    return { success: true };
  }

  async unregisterDevice(userId: string, pushToken: string) {
    await this.notificationDeviceRepository.delete({ userId, pushToken });
    return { success: true };
  }

  async sendCrmOrderBadge(badgeCount: number, alert: boolean) {
    const devices = await this.notificationDeviceRepository.find();
    if (!devices.length) {
      return { success: true, sent: 0 };
    }

    const payloads = devices.map((device) => ({
      to: device.pushToken,
      channelId: 'orders',
      badge: badgeCount,
      data: { type: 'crm_order_badge', pendingOrders: String(badgeCount) },
      ...(alert
        ? {
            title: 'Đơn hàng chờ xử lý',
            body: `Hiện có ${badgeCount} đơn hàng cần xử lý.`,
            sound: 'default' as const,
          }
        : { contentAvailable: true }),
    }));

    return this.sendExpoPush(payloads);
  }

  async sendCrmChatMessage(conversationId: string, senderName: string, preview: string) {
    const admins = await this.dataSource.query(
      'SELECT id FROM tbl_account WHERE role = ? AND status = 1',
      ['admin'],
    ) as Array<{ id: number | string }>;
    if (!admins.length) {
      return { success: true, sent: 0 };
    }

    const devices = await this.notificationDeviceRepository.find({
      where: { userId: In(admins.map((admin) => String(admin.id))) },
    });
    const payloads = devices.map((device) => ({
      to: device.pushToken,
      channelId: 'chat',
      badge: 1,
      title: 'Tin nhắn mới từ khách hàng',
      body: `${senderName}: ${preview}`.slice(0, 240),
      sound: 'default' as const,
      data: { type: 'crm_chat_message', conversationId, senderName },
    }));
    return this.sendExpoPush(payloads);
  }

  private async sendExpoPush(
    payloads: Array<{
      to: string;
      channelId: string;
      badge: number;
      data: Record<string, string>;
      title?: string;
      body?: string;
      sound?: 'default';
      contentAvailable?: boolean;
    }>,
  ) {
    if (!payloads.length) return { success: true, sent: 0 };
    let sent = 0;
    for (let index = 0; index < payloads.length; index += 100) {
      const batch = payloads.slice(index, index + 100);
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(batch),
      });

      if (!response.ok) {
        throw new Error(`Expo push request failed (${response.status})`);
      }

      const result = await response.json() as {
        data?: Array<{ status?: string; message?: string; details?: { error?: string } }>;
      };
      const tickets = Array.isArray(result.data) ? result.data : [];
      sent += tickets.filter((ticket) => ticket.status === 'ok').length;

      const invalidTokens = tickets.flatMap((ticket, ticketIndex) =>
        ticket.details?.error === 'DeviceNotRegistered'
          ? [batch[ticketIndex].to]
          : [],
      );
      if (invalidTokens.length) {
        await this.notificationDeviceRepository.delete({ pushToken: In(invalidTokens) });
      }

      const failures = tickets.filter((ticket) =>
        ticket.status !== 'ok' && ticket.details?.error !== 'DeviceNotRegistered',
      );
      if (failures.length || tickets.length !== batch.length) {
        const reason = failures[0]?.message;
        throw new Error(
          `Expo rejected ${failures.length || batch.length - tickets.length} CRM push notification(s)${reason ? `: ${reason}` : ''}`,
        );
      }
    }

    return { success: true, sent };
  }
  
  async sendPushNotification(
    token: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ) {
    try {
      const message: admin.messaging.Message = {
        token,
        notification: {
          title,
          body,
        },
        data,
      };

      const response = await admin.messaging().send(message);

      return {
        success: true,
        messageId: response,
      };
    } catch (error) {
      console.error('FCM Error:', error);

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async getUserNotifications(userId: string) {
    return this.notificationRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async createNotification(data: { userId: string; title: string; message: string; type?: string; metadata?: Record<string, any> }) {
    const notification = this.notificationRepository.create({
      userId: data.userId,
      title: data.title,
      message: data.message,
      type: data.type || 'system',
      metadata: data.metadata,
      isRead: false,
    });
    return this.notificationRepository.save(notification);
  }

  async markAsRead(id: string) {
    const notification = await this.notificationRepository.findOne({ where: { id } });
    if (!notification) {
      throw new Error('Notification not found');
    }
    notification.isRead = true;
    notification.readAt = new Date();
    return this.notificationRepository.save(notification);
  }
}