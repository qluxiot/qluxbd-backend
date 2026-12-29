import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../common/scope';
import { Customer } from '../customers/customer.entity';
import { User } from '../users/user.entity';
import { ProjectActivity } from './project-activity.entity';
import { ProjectSimulation } from './project-simulation.entity';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_code', length: 30, unique: true })
  projectCode: string;

  @Index()
  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @ManyToOne(() => Customer, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer: Customer;

  @Index()
  @Column({ name: 'owner_id' })
  ownerId: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @Column({ name: 'project_name', length: 200 })
  projectName: string;

  @Column({ name: 'site_location', type: 'text' })
  siteLocation: string;

  @Column({ name: 'products_offered', type: 'text', array: true })
  productsOffered: string[];

  @Column({
    name: 'project_value',
    type: 'numeric',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  projectValue: number;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: string | null;

  @Column({ name: 'estimated_completion_date', type: 'date', nullable: true })
  estimatedCompletionDate: string | null;

  @Column({ length: 50, default: 'Lead / Inquiry' })
  stage: string;

  @Column({ name: 'progress_percentage', type: 'smallint', default: 10 })
  progressPercentage: number;

  @Column({ name: 'progress_remark', type: 'text', nullable: true })
  progressRemark: string | null;

  @Column({ name: 'lost_reason', type: 'text', nullable: true })
  lostReason: string | null;

  @Index()
  @Column({ name: 'next_follow_up_date', type: 'date', nullable: true })
  nextFollowUpDate: string | null;

  @OneToMany(() => ProjectActivity, (a) => a.project)
  activities: ProjectActivity[];

  @OneToMany(() => ProjectSimulation, (s) => s.project)
  simulations: ProjectSimulation[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
