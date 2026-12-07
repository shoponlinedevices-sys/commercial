import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ProductModule } from './product/product.module';
import { AuthModule } from './auth/auth.module';
import { AdsModule } from './ads/ads.module';
import { CartModule } from './cart/cart.module';
import { OrderModule } from './order/order.module';
import { NotificationModule } from './notification/notification.module';
import { UserProfileModule } from './user-profile/user-profile.module';
import { DeliveryAddressModule } from './delivery-address/delivery-address.module';
import { PaymentMethodModule } from './payment-method/payment-method.module';
import { EmailModule } from './email/email.module';
import { FeatureSettingsModule } from './feature-settings/feature-settings.module';
import { GrpcClientsModule } from '../infrastructure/grpc/grpc-clients.module';
import { IdentityModule } from './identity/identity.module';
import { HistoryLogModule } from './history-log/history-log.module';
import { ViewEventsModule } from './view-events/view-events.module';
import { InventoryModule } from './inventory/inventory.module';
import { SupplierCostsModule } from './supplier-costs/supplier-costs.module';
import { ChatModule } from './chat/chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    GrpcClientsModule, IdentityModule, CartModule, ProductModule, AuthModule, AdsModule, OrderModule, NotificationModule, UserProfileModule, DeliveryAddressModule, PaymentMethodModule, EmailModule, FeatureSettingsModule, HistoryLogModule, ViewEventsModule, InventoryModule, SupplierCostsModule, ChatModule,
  ],
})
export class AppModule {}
