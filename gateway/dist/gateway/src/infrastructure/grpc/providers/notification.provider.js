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
exports.NotificationProvider = void 0;
const common_1 = require("@nestjs/common");
const rxjs_1 = require("rxjs");
let NotificationProvider = class NotificationProvider {
    constructor(client) {
        this.client = client;
    }
    onModuleInit() {
        this.notificationService = this.client.getService('NotificationService');
    }
    async sendPushNotificationToUser(data) {
        return (0, rxjs_1.firstValueFrom)(this.notificationService.sendNotification(data));
    }
    async registerDevice(userId, pushToken) {
        return (0, rxjs_1.firstValueFrom)(this.notificationService.registerDevice({ userId, pushToken }));
    }
    async unregisterDevice(userId, pushToken) {
        return (0, rxjs_1.firstValueFrom)(this.notificationService.unregisterDevice({ userId, pushToken }));
    }
    async sendCrmOrderBadge(badgeCount, alert) {
        return (0, rxjs_1.firstValueFrom)(this.notificationService.sendCrmOrderBadge({ badgeCount, alert }));
    }
    async sendCrmChatMessage(data) {
        return (0, rxjs_1.firstValueFrom)(this.notificationService.sendCrmChatMessage(data));
    }
    async getUserNotifications(userId) {
        const response = await (0, rxjs_1.firstValueFrom)(this.notificationService.getUserNotifications({ userId }));
        return response.notifications;
    }
    async markAsRead(id) {
        const response = await (0, rxjs_1.firstValueFrom)(this.notificationService.markNotificationAsRead({ id }));
        return response.notification;
    }
};
exports.NotificationProvider = NotificationProvider;
exports.NotificationProvider = NotificationProvider = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)('GRPC_NOTIFICATIONS_SERVICE')),
    __metadata("design:paramtypes", [Object])
], NotificationProvider);
//# sourceMappingURL=notification.provider.js.map