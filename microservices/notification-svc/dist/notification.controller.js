"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationController = void 0;
const common_1 = require("@nestjs/common");
const microservices_1 = require("@nestjs/microservices");
const notification_service_1 = require("./notification.service");
const jwt_auth_guard_1 = require("./guards/jwt-auth.guard");
let NotificationController = class NotificationController {
    constructor(notificationService) {
        this.notificationService = notificationService;
    }
    sendNotification(data) {
        return this.notificationService.sendPushNotification(data.token, data.title, data.body, data.data);
    }
    registerDevice(data) {
        return this.notificationService.registerDevice(data.userId, data.pushToken);
    }
    unregisterDevice(data) {
        return this.notificationService.unregisterDevice(data.userId, data.pushToken);
    }
    sendCrmOrderBadge(data) {
        return this.notificationService.sendCrmOrderBadge(data.badgeCount, data.alert);
    }
    createNotificationGrpc(data) {
        return this.notificationService.createNotification({
            ...data,
            metadata: data.metadata || {},
        });
    }
    async getUserNotificationsGrpc(data) {
        const notifications = await this.notificationService.getUserNotifications(data.userId);
        return { notifications: notifications.map((notification) => this.toGrpcNotification(notification)) };
    }
    async markNotificationAsReadGrpc(data) {
        const notification = await this.notificationService.markAsRead(data.id);
        return { notification: notification ? this.toGrpcNotification(notification) : undefined };
    }
    toGrpcNotification(notification) {
        return {
            ...notification,
            readAt: notification.readAt?.toISOString() || '',
            createdAt: notification.createdAt.toISOString(),
            updatedAt: notification.updatedAt.toISOString(),
        };
    }
    async getUserNotifications(userId) {
        return this.notificationService.getUserNotifications(userId);
    }
    async createNotification(body) {
        return this.notificationService.createNotification(body);
    }
    async markAsRead(id) {
        return this.notificationService.markAsRead(id);
    }
};
exports.NotificationController = NotificationController;
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'SendNotification'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "sendNotification", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'RegisterDevice'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "registerDevice", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'UnregisterDevice'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "unregisterDevice", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'SendCrmOrderBadge'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "sendCrmOrderBadge", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'CreateNotification'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "createNotificationGrpc", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'GetUserNotifications'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "getUserNotificationsGrpc", null);
__decorate([
    (0, microservices_1.GrpcMethod)('NotificationService', 'MarkNotificationAsRead'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "markNotificationAsReadGrpc", null);
__decorate([
    (0, common_1.Get)('user/:userId'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "getUserNotifications", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "createNotification", null);
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Post)(':id/read'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "markAsRead", null);
exports.NotificationController = NotificationController = __decorate([
    (0, common_1.Controller)('notifications'),
    __metadata("design:paramtypes", [notification_service_1.NotificationService])
], NotificationController);
//# sourceMappingURL=notification.controller.js.map