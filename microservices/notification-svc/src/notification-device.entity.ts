import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('notification_devices')
export class NotificationDeviceEntity {
  @PrimaryGeneratedColumn('increment', { type: 'bigint', unsigned: true })
  id!: string;

  @Index('idx_notification_device_user')
  @Column({ type: 'bigint', unsigned: true })
  userId!: string;

  @Index('uq_notification_device_push_token', { unique: true })
  @Column({ length: 255 })
  pushToken!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
