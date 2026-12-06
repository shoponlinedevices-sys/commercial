import { Injectable } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserProfileEntity } from './user-profile.entity';
import { User } from './user.entity';
import { DeliveryAddressEntity } from './delivery-address.entity';
import { PaymentMethodEntity } from './payment-method.entity';
import { HistoryLogEntity } from './history-log.entity';

type AccountPaymentSettingsPatch = {
  prepayment_enabled?: number;
  cash_on_delivery_enabled?: number;
  payment_settings?: {
    show_only_prepayment?: boolean;
    show_both_options?: boolean;
  };
};

@Injectable()
export class ContactsService {
  constructor(
    @Inject('DATA_SOURCE')
    private readonly dataSource: DataSource,
  ) {}

  private get userProfileRepository() {
    return this.dataSource.getRepository(UserProfileEntity);
  }

  private get userRepository() {
    return this.dataSource.getRepository(User);
  }

  private get deliveryAddressRepository() {
    return this.dataSource.getRepository(DeliveryAddressEntity);
  }

  private get paymentMethodRepository() {
    return this.dataSource.getRepository(PaymentMethodEntity);
  }

  async getHistoryLogs(limit = 200) {
    return this.dataSource.getRepository(HistoryLogEntity).find({
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 500),
    });
  }

  // User Profile
  async getUserProfile(userId: number) {
    const userProfile = await this.userProfileRepository.findOne({
      where: { id: userId },
    });

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new RpcException({
        code: status.NOT_FOUND,
        message: 'User profile not found',
      });
    }

    return {
      userProfile: {
        id: user.id,
        username: userProfile?.username || user.username,
        fullName: userProfile?.fullName || user.fullName,
        phone: userProfile?.phone || user.phone || null,
        email: userProfile?.email || user.email,
        avatar: userProfile?.avatar || null,
      },
    };
  }

  async updateUserProfile(data: {
    userId: number;
    fullName?: string;
    phone?: string;
    email?: string;
    avatar?: string;
  }) {
    let userProfile = await this.userProfileRepository.findOne({
      where: { id: data.userId },
    });

    if (!userProfile) {
      const user = await this.userRepository.findOne({ where: { id: data.userId } });
      if (!user) {
        throw new Error('User profile not found');
      }

      userProfile = this.userProfileRepository.create({
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        phone: null,
        email: user.email,
        avatar: null,
      });
    }

    if (data.fullName) userProfile.fullName = data.fullName;
    if (data.phone) userProfile.phone = data.phone;
    if (data.email) userProfile.email = data.email;
    if (data.avatar) userProfile.avatar = data.avatar;

    const updated = await this.userProfileRepository.save(userProfile);
    return { userProfile: updated };
  }

  // Delivery Address
  async getDeliveryAddresses(userId: number) {
    const addresses = await this.deliveryAddressRepository.find({
      where: { userId },
    });
    return { addresses };
  }

  async getDeliveryAddress(id: number) {
    const address = await this.deliveryAddressRepository.findOne({
      where: { id },
    });

    if (!address) {
      throw new Error('Delivery address not found');
    }

    return { address };
  }

  async getDefaultDeliveryAddress(userId: number) {
    const address = await this.deliveryAddressRepository.findOne({
      where: { userId, isDefault: true },
    });

    if (!address) {
      throw new Error('Default delivery address not found');
    }

    return { address };
  }

  async createDeliveryAddress(data: {
    userId: number;
    recipientName: string;
    phone: string;
    address: string;
    city: string;
    district: string;
    ward: string;
    isDefault: boolean;
  }) {
    const address = this.deliveryAddressRepository.create(data);
    const saved = await this.deliveryAddressRepository.save(address);
    return { address: saved };
  }

  async updateDeliveryAddress(data: {
    id: number;
    recipientName?: string;
    phone?: string;
    address?: string;
    city?: string;
    district?: string;
    ward?: string;
    isDefault?: boolean;
  }) {
    const address = await this.deliveryAddressRepository.findOne({
      where: { id: data.id },
    });

    if (!address) {
      throw new Error('Delivery address not found');
    }

    if (data.recipientName) address.recipientName = data.recipientName;
    if (data.phone) address.phone = data.phone;
    if (data.address) address.address = data.address;
    if (data.city) address.city = data.city;
    if (data.district) address.district = data.district;
    if (data.ward) address.ward = data.ward;
    if (data.isDefault !== undefined) address.isDefault = data.isDefault;

    const updated = await this.deliveryAddressRepository.save(address);
    return { address: updated };
  }

  async deleteDeliveryAddress(id: number) {
    const address = await this.deliveryAddressRepository.findOne({
      where: { id },
    });

    if (!address) {
      throw new Error('Delivery address not found');
    }

    await this.deliveryAddressRepository.remove(address);
    return { success: true };
  }

  async setDefaultDeliveryAddress(userId: number, addressId: number) {
    // Unset all default addresses for this user
    await this.deliveryAddressRepository.update(
      { userId },
      { isDefault: false }
    );

    // Set the new default
    const address = await this.deliveryAddressRepository.findOne({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new Error('Delivery address not found');
    }

    address.isDefault = true;
    await this.deliveryAddressRepository.save(address);
    return { success: true };
  }

  // Payment Method
  async getPaymentMethods(userId: number) {
    const paymentMethods = await this.paymentMethodRepository.find({
      where: { userId },
    });
    return { paymentMethods };
  }

  async getPaymentMethod(id: number) {
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { id },
    });

    if (!paymentMethod) {
      throw new Error('Payment method not found');
    }

    return { paymentMethod };
  }

  async getDefaultPaymentMethod(userId: number) {
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { userId, isDefault: true },
    });

    if (!paymentMethod) {
      throw new Error('Default payment method not found');
    }

    return { paymentMethod };
  }

  async createPaymentMethod(data: {
    userId: number;
    type: string;
    provider?: string;
    accountNumber?: string;
    accountName?: string;
    isDefault?: boolean;
  }) {
    const paymentMethod = this.paymentMethodRepository.create({
      ...data,
      provider: data.provider ?? '',
      accountNumber: data.accountNumber ?? '',
      accountName: data.accountName ?? '',
      isDefault: data.isDefault ?? false,
    });
    const saved = await this.paymentMethodRepository.save(paymentMethod);
    return { paymentMethod: saved };
  }

  async updatePaymentMethod(data: {
    id: number;
    type?: string;
    provider?: string;
    accountNumber?: string;
    accountName?: string;
    isDefault?: boolean;
  }) {
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { id: data.id },
    });

    if (!paymentMethod) {
      throw new Error('Payment method not found');
    }

    if (data.type) paymentMethod.type = data.type;
    if (data.provider) paymentMethod.provider = data.provider;
    if (data.accountNumber) paymentMethod.accountNumber = data.accountNumber;
    if (data.accountName) paymentMethod.accountName = data.accountName;
    if (data.isDefault !== undefined) paymentMethod.isDefault = data.isDefault;

    const updated = await this.paymentMethodRepository.save(paymentMethod);
    return { paymentMethod: updated };
  }

  async deletePaymentMethod(id: number) {
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { id },
    });

    if (!paymentMethod) {
      throw new Error('Payment method not found');
    }

    await this.paymentMethodRepository.remove(paymentMethod);
    return { success: true };
  }

  async setDefaultPaymentMethod(userId: number, paymentMethodId: number) {
    // Unset all default payment methods for this user
    await this.paymentMethodRepository.update(
      { userId },
      { isDefault: false }
    );

    // Set the new default
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { id: paymentMethodId, userId },
    });

    if (!paymentMethod) {
      throw new Error('Payment method not found');
    }

    paymentMethod.isDefault = true;
    await this.paymentMethodRepository.save(paymentMethod);
    return { success: true };
  }

  async getAccountPaymentSettings(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      return {
        prepaymentEnabled: 1,
        cashOnDeliveryEnabled: 1,
        paymentSettingsJson: JSON.stringify({
          show_only_prepayment: false,
          show_both_options: true,
        }),
      };
    }

    return {
      prepaymentEnabled: user.prepaymentEnabled ?? 1,
      cashOnDeliveryEnabled: user.cashOnDeliveryEnabled ?? 1,
      paymentSettingsJson: user.paymentSettings ? JSON.stringify(user.paymentSettings) : '',
    };
  }

  async getAvailablePaymentMethods(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      return { paymentMethods: ['cash', 'card', 'bank_transfer', 'momo', 'zalopay'] };
    }

    const settings = user.paymentSettings || { show_only_prepayment: false, show_both_options: true };
    const paymentMethods: string[] = [];

    if (settings.show_only_prepayment) {
      if (user.prepaymentEnabled === 1) {
        paymentMethods.push('prepayment');
      }
    } else if (settings.show_both_options) {
      if (user.prepaymentEnabled === 1) {
        paymentMethods.push('prepayment');
      }
      if (user.cashOnDeliveryEnabled === 1) {
        paymentMethods.push('cash_on_delivery');
      }
    }

    if (paymentMethods.length === 0) {
      paymentMethods.push('cash', 'card', 'bank_transfer', 'momo', 'zalopay');
    }

    return { paymentMethods };
  }

  async updateAccountPaymentSettings(userId: number, settings: AccountPaymentSettingsPatch) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new RpcException({
        code: status.NOT_FOUND,
        message: 'Account not found. Please create an account first.',
      });
    }

    if (settings.prepayment_enabled !== undefined) {
      user.prepaymentEnabled = settings.prepayment_enabled;
    }
    if (settings.cash_on_delivery_enabled !== undefined) {
      user.cashOnDeliveryEnabled = settings.cash_on_delivery_enabled;
    }
    if (settings.payment_settings !== undefined) {
      user.paymentSettings = settings.payment_settings;
    }

    await this.userRepository.save(user);
    return this.getAccountPaymentSettings(userId);
  }
}
