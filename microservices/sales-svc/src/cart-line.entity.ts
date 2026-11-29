import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

import { CartEntity } from './cart.entity';

@Entity('cart_lines')
export class CartLineEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index('idx_cart_id')
  @Column({ name: 'cartId', type: 'int' })
  cartId: number;

  @ManyToOne(
    () => CartEntity,
    (cart) => cart.cartLines,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'cartId' })
  cart: CartEntity;

  @Index('idx_product_id')
  @Column()
  productId: number;

  @Column({ default: 1 })
  quantity: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  unitPrice: number;

  @Column({ default: 1 })
  status: number;

  @Column({ nullable: true })
  name?: string;

  @Column({ nullable: true })
  image?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}