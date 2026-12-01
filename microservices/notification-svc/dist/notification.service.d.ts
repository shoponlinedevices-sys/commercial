import { DataSource } from 'typeorm';
import { NotificationEntity } from './notification.entity';
export declare class NotificationService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private get notificationRepository();
    private get notificationDeviceRepository();
    registerDevice(userId: string, pushToken: string): Promise<{
        success: boolean;
    }>;
    unregisterDevice(userId: string, pushToken: string): Promise<{
        success: boolean;
    }>;
    sendCrmOrderBadge(badgeCount: number, alert: boolean): Promise<{
        success: boolean;
        sent: number;
    }>;
    sendPushNotification(token: string, title: string, body: string, data?: Record<string, string>): Promise<{
        success: boolean;
        messageId: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        messageId?: undefined;
    }>;
    getUserNotifications(userId: string): Promise<NotificationEntity[]>;
    createNotification(data: {
        userId: string;
        title: string;
        message: string;
        type?: string;
        metadata?: Record<string, any>;
    }): Promise<NotificationEntity>;
    markAsRead(id: string): Promise<NotificationEntity>;
}
