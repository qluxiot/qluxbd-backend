import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Customer } from './customer.entity';

@Entity('customer_pics')
@Unique(['customerId', 'picOrder'])
export class CustomerPic {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => Customer, (c) => c.pics, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer: Customer;

  @Column({ name: 'pic_order', type: 'smallint' })
  picOrder: number;

  @Column({ name: 'full_name', length: 100 })
  fullName: string;

  @Column({ name: 'phone_number', length: 30 })
  phoneNumber: string;

  @Column({ length: 150 })
  email: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  designation: string | null;

  @Column({ name: 'customer_type', type: 'varchar', length: 50, nullable: true })
  customerType: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;
}
