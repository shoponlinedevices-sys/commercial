"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const product_module_1 = require("./product/product.module");
const auth_module_1 = require("./auth/auth.module");
const ads_module_1 = require("./ads/ads.module");
const cart_module_1 = require("./cart/cart.module");
const order_module_1 = require("./order/order.module");
const notification_module_1 = require("./notification/notification.module");
const user_profile_module_1 = require("./user-profile/user-profile.module");
const delivery_address_module_1 = require("./delivery-address/delivery-address.module");
const payment_method_module_1 = require("./payment-method/payment-method.module");
const email_module_1 = require("./email/email.module");
const feature_settings_module_1 = require("./feature-settings/feature-settings.module");
const grpc_clients_module_1 = require("../infrastructure/grpc/grpc-clients.module");
const identity_module_1 = require("./identity/identity.module");
const history_log_module_1 = require("./history-log/history-log.module");
const view_events_module_1 = require("./view-events/view-events.module");
const inventory_module_1 = require("./inventory/inventory.module");
const supplier_costs_module_1 = require("./supplier-costs/supplier-costs.module");
const chat_module_1 = require("./chat/chat.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: '.env',
            }),
            grpc_clients_module_1.GrpcClientsModule, identity_module_1.IdentityModule, cart_module_1.CartModule, product_module_1.ProductModule, auth_module_1.AuthModule, ads_module_1.AdsModule, order_module_1.OrderModule, notification_module_1.NotificationModule, user_profile_module_1.UserProfileModule, delivery_address_module_1.DeliveryAddressModule, payment_method_module_1.PaymentMethodModule, email_module_1.EmailModule, feature_settings_module_1.FeatureSettingsModule, history_log_module_1.HistoryLogModule, view_events_module_1.ViewEventsModule, inventory_module_1.InventoryModule, supplier_costs_module_1.SupplierCostsModule, chat_module_1.ChatModule,
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map