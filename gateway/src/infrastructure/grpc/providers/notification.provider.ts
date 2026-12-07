import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import { firstValueFrom, Observable } from 'rxjs';

interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  metadata: Record<string, string>;
  isRead: boolean;
  readAt: string;
  createdAt: string;
  updatedAt: string;
}

interface NotificationGrpcService {
  sendNotification(data: any): Observable<any>;
  registerDevice(data: { userId: string; pushToken: string }): Observable<{ success: boolean }>;
  unregisterDevice(data: { userId: string; pushToken: string }): Observable<{ success: boolean }>;
  sendCrmOrderBadge(data: { badgeCount: number; alert: boolean }): Observable<{ success: boolean; sent: number }>;
  sendCrmChatMessage(data: { conversationId: string; senderName: string; preview: string }): Observable<{ success: boolean; sent: number }>;
  getUserNotifications(data: { userId: string }): Observable<{ notifications: NotificationRecord[] }>;
  markNotificationAsRead(data: { id: string }): Observable<{ notification?: NotificationRecord }>;
}

@Injectable()
export class NotificationProvider implements OnModuleInit {
  private notificationService!: NotificationGrpcService;

  constructor(@Inject('GRPC_NOTIFICATIONS_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.notificationService = this.client.getService<NotificationGrpcService>('NotificationService');
  }

  async sendPushNotificationToUser(data: any) {
    return firstValueFrom(this.notificationService.sendNotification(data));
  }

  async registerDevice(userId: string, pushToken: string) {
    return firstValueFrom(this.notificationService.registerDevice({ userId, pushToken }));
  }

  async unregisterDevice(userId: string, pushToken: string) {
    return firstValueFrom(this.notificationService.unregisterDevice({ userId, pushToken }));
  }

  async sendCrmOrderBadge(badgeCount: number, alert: boolean) {
    return firstValueFrom(this.notificationService.sendCrmOrderBadge({ badgeCount, alert }));
  }

  async sendCrmChatMessage(data: { conversationId: string; senderName: string; preview: string }) {
    return firstValueFrom(this.notificationService.sendCrmChatMessage(data));
  }

  async getUserNotifications(userId: string) {
    const response = await firstValueFrom(this.notificationService.getUserNotifications({ userId }));
    return response.notifications;
  }

  async markAsRead(id: string) {
    const response = await firstValueFrom(this.notificationService.markNotificationAsRead({ id }));
    return response.notification;
  }
}
