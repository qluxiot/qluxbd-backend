import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module';
import { ProjectActivity } from './project-activity.entity';
import { ProjectSimulation } from './project-simulation.entity';
import { Project } from './project.entity';
import { SimulationReport } from './simulation-report.entity';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [TypeOrmModule.forFeature([Project, ProjectActivity, ProjectSimulation, SimulationReport]), CustomersModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
