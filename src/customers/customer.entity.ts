import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { CustomerPic } from './customer-pic.entity';

@Entity('customers')
export class Customer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'customer_code', length: 30, unique: true })
  customerCode: string;

  @Column({ name: 'company_name', length: 200 })
  companyName: string;

  @Column({ type: 'text' })
  address: string;

  @Column({ name: 'state_region', type: 'varchar', length: 100, nullable: true })
  stateRegion: string | null;

  @Column({ name: 'customer_type', type: 'varchar', length: 50, nullable: true })
  customerType: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ name: 'owner_id' })
  ownerId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(() => CustomerPic, (pic) => pic.customer, { cascade: true })
  pics: CustomerPic[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
