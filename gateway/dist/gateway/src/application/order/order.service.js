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
exports.OrderService = void 0;
exports.countPendingOrders = countPendingOrders;
const common_1 = require("@nestjs/common");
const rxjs_1 = require("rxjs");
const order_repository_1 = require("../../domain/order/order.repository");
const inventory_grpc_client_1 = require("../../infrastructure/grpc/inventory-grpc.client");
function countPendingOrders(orders) {
    return orders.filter((order) => ['pending', 'new'].includes((order.status || '').toLowerCase())).length;
}
let OrderService = class OrderService {
    constructor(orderRepository, notificationClient, orderClient, inventoryClient) {
        this.orderRepository = orderRepository;
        this.notificationClient = notificationClient;
        this.orderClient = orderClient;
        this.inventoryClient = inventoryClient;
    }
    onModuleInit() {
        this.notificationService = this.notificationClient.getService('NotificationService');
        this.orderService = this.orderClient.getService('OrdersService');
    }
    async callInventory(action, payload) {
        const stock = payload;
        switch (action) {
            case 'reserve':
                return await this.inventoryClient.reserveStock(stock);
            case 'release':
                return await this.inventoryClient.releaseStock(stock);
            case 'sale':
                return await this.inventoryClient.saleStock(stock);
            case 'return':
                return await this.inventoryClient.returnInventory(stock);
        }
    }
    async reserveOrderLines(cartLines, createdBy) {
        var _a;
        const results = [];
        for (const [index, line] of (cartLines || []).entries()) {
            const productId = Number(line.productId);
            const quantity = Number(line.quantity || 0);
            if (!productId || quantity <= 0) {
                continue;
            }
            const referenceId = `ORD-RES-${Date.now()}-${index}`;
            const result = await this.callInventory('reserve', {
                productId,
                quantity,
                referenceType: 'order',
                referenceId,
                note: `Đặt hàng - ${createdBy !== null && createdBy !== void 0 ? createdBy : 'gateway'}`,
                createdBy,
            });
            results.push({ productId, quantity, referenceId });
            if ((_a = result === null || result === void 0 ? void 0 : result.transaction) === null || _a === void 0 ? void 0 : _a.referenceId) {
                results[results.length - 1].referenceId = result.transaction.referenceId;
            }
        }
        return results;
    }
    async releaseOrderLines(cartLines, createdBy) {
        for (const [index, line] of (cartLines || []).entries()) {
            const productId = Number(line.productId);
            const quantity = Number(line.quantity || 0);
            if (!productId || quantity <= 0) {
                continue;
            }
            await this.callInventory('release', {
                productId,
                quantity,
                referenceType: 'order',
                referenceId: `ORD-REL-${Date.now()}-${index}`,
                note: `Huỷ / giải phóng kho - ${createdBy !== null && createdBy !== void 0 ? createdBy : 'gateway'}`,
                createdBy,
            });
        }
    }
    async updateCrmOrderBadge(alert) {
        var _a;
        try {
            const response = await (0, rxjs_1.firstValueFrom)(this.orderService.getAllOrders({}));
            const badgeCount = countPendingOrders((_a = response.orders) !== null && _a !== void 0 ? _a : []);
            await (0, rxjs_1.firstValueFrom)(this.notificationService.sendCrmOrderBadge({ badgeCount, alert }));
        }
        catch (error) {
            console.error('Failed to update CRM order badge:', error);
        }
    }
    async settleOrderInventoryForStatus(order, nextStatus, createdBy) {
        if (!order || !order.orderLines || order.orderLines.length === 0) {
            return;
        }
        const normalized = (nextStatus || '').trim().toLowerCase();
        if (normalized === 'cancelled' || normalized === 'rejected' || normalized === 'canceled') {
            await this.releaseOrderLines(order.orderLines, createdBy);
            return;
        }
        if (normalized === 'completed' || normalized === 'delivered' || normalized === 'fulfilled') {
            for (const line of order.orderLines) {
                const productId = Number(line.productId);
                const quantity = Number(line.quantity || 0);
                if (!productId || quantity <= 0) {
                    continue;
                }
                await this.callInventory('sale', {
                    productId,
                    quantity,
                    referenceType: 'order',
                    referenceId: `ORD-SALE-${order.id}-${Date.now()}`,
                    note: `Bán hàng - đơn ${order.id}`,
                    createdBy,
                });
            }
            return;
        }
        if (normalized === 'returned' || normalized === 'refund') {
            for (const line of order.orderLines) {
                const productId = Number(line.productId);
                const quantity = Number(line.quantity || 0);
                if (!productId || quantity <= 0) {
                    continue;
                }
                await this.callInventory('return', {
                    productId,
                    quantity,
                    referenceType: 'order',
                    referenceId: `ORD-RET-${order.id}-${Date.now()}`,
                    note: `Trả hàng - đơn ${order.id}`,
                    createdBy,
                });
            }
        }
    }
    async createOrder(input) {
        let reservedLines = [];
        try {
            reservedLines = await this.reserveOrderLines(input.orderLines, input.createdBy);
            const order = await (0, rxjs_1.firstValueFrom)(this.orderService.createOrder(input));
            if (input.fcmToken) {
                try {
                    await (0, rxjs_1.firstValueFrom)(this.notificationService.sendNotification({
                        token: input.fcmToken,
                        title: 'Đặt hàng thành công',
                        body: `Đơn hàng #${order.order.id} của bạn đã được đặt thành công. Tổng giá: ${order.order.totalAmount}₫`,
                        data: { orderId: order.order.id.toString(), type: 'order_created' },
                    }));
                }
                catch (error) {
                    console.error('Failed to send notification:', error);
                }
            }
            try {
                await (0, rxjs_1.firstValueFrom)(this.notificationService.createNotification({
                    userId: input.userId.toString(),
                    title: 'Đặt hàng thành công',
                    message: `Đơn hàng #${order.order.id} của bạn đã được đặt thành công. Tổng giá: ${order.order.totalAmount}₫`,
                    type: 'order',
                    metadata: { orderId: order.order.id.toString(), totalAmount: order.order.totalAmount.toString() },
                }));
            }
            catch (error) {
                console.error('Failed to save notification to database:', error);
            }
            await this.updateCrmOrderBadge(true);
            return order.order;
        }
        catch (error) {
            await this.releaseOrderLines(reservedLines, input.createdBy).catch((releaseError) => {
                console.error('Failed to release reserved inventory after order creation failure:', releaseError);
            });
            throw error;
        }
    }
    async findByUserId(userId) {
        console.log(`[OrderService] Finding orders for userId: ${userId}`);
        const orders = await (0, rxjs_1.firstValueFrom)(this.orderService.getUserOrders({ userId }));
        console.log(`[OrderService] Found ${orders.orders.length} orders for userId: ${userId}`);
        return orders.orders;
    }
    async findAll(filters) {
        var _a;
        const response = await (0, rxjs_1.firstValueFrom)(this.orderService.getAllOrders(filters));
        return (_a = response.orders) !== null && _a !== void 0 ? _a : [];
    }
    async updateStatus(orderId, status, createdBy) {
        var _a;
        const response = await (0, rxjs_1.firstValueFrom)(this.orderService.getAllOrders({}));
        const currentOrders = (_a = response.orders) !== null && _a !== void 0 ? _a : [];
        const currentOrder = currentOrders.find((order) => order.id.toString() === orderId);
        const previousStatus = (currentOrder === null || currentOrder === void 0 ? void 0 : currentOrder.status) || 'pending';
        const updated = await (0, rxjs_1.firstValueFrom)(this.orderService.updateOrderStatus({
            id: orderId,
            status,
            createdBy: createdBy === undefined ? undefined : String(createdBy),
        }));
        try {
            await this.settleOrderInventoryForStatus(updated.order, status, createdBy);
        }
        catch (error) {
            console.error(`Failed to sync inventory for order ${orderId} status ${status}:`, error);
        }
        if (previousStatus && previousStatus.toLowerCase() === 'cancelled' && status.toLowerCase() !== 'cancelled') {
            await this.reserveOrderLines((currentOrder === null || currentOrder === void 0 ? void 0 : currentOrder.orderLines) || [], createdBy).catch((reserveError) => {
                console.error('Failed to re-reserve inventory after status recovery:', reserveError);
            });
        }
        await this.updateCrmOrderBadge(false);
        return updated.order;
    }
};
exports.OrderService = OrderService;
exports.OrderService = OrderService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)('GRPC_NOTIFICATIONS_SERVICE')),
    __param(2, (0, common_1.Inject)('GRPC_ORDERS_SERVICE')),
    __metadata("design:paramtypes", [order_repository_1.OrderRepository, Object, Object, inventory_grpc_client_1.InventoryGrpcClient])
], OrderService);
//# sourceMappingURL=order.service.js.map