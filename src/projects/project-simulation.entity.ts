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
import { User } from '../users/user.entity';
import { Project } from './project.entity';
import { SimulationReport } from './simulation-report.entity';

export type SimulationStatus = 'INCOMPLETE' | 'PENDING' | 'COMPLETED';

@Entity('project_simulations')
export class ProjectSimulation {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @ManyToOne(() => Project, (p) => p.simulations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column({ name: 'simulation_number', type: 'int' })
  simulationNumber: number;

  @Column({ length: 100 })
  title: string;

  @Column({ type: 'varchar', length: 20, default: 'INCOMPLETE' })
  status: SimulationStatus;

  @Index()
  @Column({ name: 'assigned_to_id', type: 'int', nullable: true })
  assignedToId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_to_id' })
  assignedTo: User | null;

  @Column({ name: 'claimed_at', type: 'timestamptz', nullable: true })
  claimedAt: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ name: 'drawing_file_name', type: 'varchar', length: 255, nullable: true })
  drawingFileName: string | null;

  @Column({ name: 'drawing_file_path', type: 'text', nullable: true })
  drawingFilePath: string | null;

  @Column({ name: 'drawing_description', type: 'text', nullable: true })
  drawingDescription: string | null;

  @OneToMany(() => SimulationReport, (r) => r.simulation)
  reports: SimulationReport[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
