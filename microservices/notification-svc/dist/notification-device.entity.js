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
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationDeviceEntity = void 0;
const typeorm_1 = require("typeorm");
let NotificationDeviceEntity = class NotificationDeviceEntity {
};
exports.NotificationDeviceEntity = NotificationDeviceEntity;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('increment', { type: 'bigint', unsigned: true }),
    __metadata("design:type", String)
], NotificationDeviceEntity.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Index)('idx_notification_device_user'),
    (0, typeorm_1.Column)({ type: 'bigint', unsigned: true }),
    __metadata("design:type", String)
], NotificationDeviceEntity.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.Index)('uq_notification_device_push_token', { unique: true }),
    (0, typeorm_1.Column)({ length: 255 }),
    __metadata("design:type", String)
], NotificationDeviceEntity.prototype, "pushToken", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], NotificationDeviceEntity.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], NotificationDeviceEntity.prototype, "updatedAt", void 0);
exports.NotificationDeviceEntity = NotificationDeviceEntity = __decorate([
    (0, typeorm_1.Entity)('notification_devices')
], NotificationDeviceEntity);
//# sourceMappingURL=notification-device.entity.js.map