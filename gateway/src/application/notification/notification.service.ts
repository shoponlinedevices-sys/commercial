import { Injectable } from '@nestjs/common';
import { NotificationProvider } from '../../infrastructure/grpc/providers/notification.provider';

@Injectable()
export class NotificationService {
  constructor(private readonly notificationProvider: NotificationProvider) {}

  async getUserNotifications(userId: string) {
    return this.notificationProvider.getUserNotifications(userId);
  }

  async markAsRead(id: string) {
    return this.notificationProvider.markAsRead(id);
  }

  async registerDevice(userId: string, pushToken: string) {
    return this.notificationProvider.registerDevice(userId, pushToken);
  }

  async unregisterDevice(userId: string, pushToken: string) {
    return this.notificationProvider.unregisterDevice(userId, pushToken);
  }
}
