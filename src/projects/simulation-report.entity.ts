import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { ProjectSimulation } from './project-simulation.entity';

@Entity('simulation_reports')
export class SimulationReport {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: 'simulation_id' })
  simulationId: number;

  @ManyToOne(() => ProjectSimulation, (s) => s.reports, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'simulation_id' })
  simulation: ProjectSimulation;

  @Column({ type: 'int', default: 0 })
  version: number;

  @Column({ length: 100 })
  label: string;

  @Column({ name: 'file_name', length: 255 })
  fileName: string;

  @Column({ name: 'file_path', type: 'text' })
  filePath: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'uploaded_by_id', type: 'int', nullable: true })
  uploadedById: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploaded_by_id' })
  uploadedBy: User | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
