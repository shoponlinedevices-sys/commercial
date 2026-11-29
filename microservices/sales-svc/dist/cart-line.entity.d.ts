import { CartEntity } from './cart.entity';
export declare class CartLineEntity {
    id: number;
    cartId: number;
    cart: CartEntity;
    productId: number;
    quantity: number;
    unitPrice: number;
    status: number;
    name?: string;
    image?: string;
    createdAt: Date;
    updatedAt: Date;
}
