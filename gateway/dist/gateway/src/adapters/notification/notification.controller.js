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
const jwt_auth_guard_1 = require("../../domain/identity/jwt-auth.guard");
const notification_service_1 = require("../../application/notification/notification.service");
let NotificationController = class NotificationController {
    constructor(notificationService) {
        this.notificationService = notificationService;
    }
    async registerDevice(body, request) {
        var _a;
        if (typeof (body === null || body === void 0 ? void 0 : body.pushToken) !== 'string' || !body.pushToken || body.pushToken.length > 255) {
            throw new common_1.BadRequestException('pushToken must be a non-empty string of at most 255 characters');
        }
        if (!((_a = request.user) === null || _a === void 0 ? void 0 : _a.id)) {
            throw new common_1.BadRequestException('authenticated user is required');
        }
        return this.notificationService.registerDevice(String(request.user.id), body.pushToken);
    }
    async unregisterDevice(body, request) {
        var _a;
        if (typeof (body === null || body === void 0 ? void 0 : body.pushToken) !== 'string' || !body.pushToken || body.pushToken.length > 255) {
            throw new common_1.BadRequestException('pushToken must be a non-empty string of at most 255 characters');
        }
        if (!((_a = request.user) === null || _a === void 0 ? void 0 : _a.id)) {
            throw new common_1.BadRequestException('authenticated user is required');
        }
        return this.notificationService.unregisterDevice(String(request.user.id), body.pushToken);
    }
    async getUserNotifications(userId) {
        return this.notificationService.getUserNotifications(userId);
    }
    async markAsRead(id) {
        return this.notificationService.markAsRead(id);
    }
};
exports.NotificationController = NotificationController;
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Post)('devices'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "registerDevice", null);
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Delete)('devices'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "unregisterDevice", null);
__decorate([
    (0, common_1.Get)('user/:userId'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "getUserNotifications", null);
__decorate([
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