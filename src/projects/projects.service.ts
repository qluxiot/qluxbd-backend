import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { AppCacheService } from '../common/app-cache.service';
import { ownerScope } from '../common/scope';
import { Stage, STAGE_PROGRESS } from '../common/stages';
import { CustomersService } from '../customers/customers.service';
import { NotificationsService } from '../notifications/notifications.service';
import { User } from '../users/user.entity';
import { ProjectActivity } from './project-activity.entity';
import { generateProjectCode } from './project-code';
import { ProjectSimulation } from './project-simulation.entity';
import { Project } from './project.entity';
import { CreateProjectDto, UpdateProjectDto } from './projects.dto';
import { SimulationReport } from './simulation-report.entity';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project) private readonly repo: Repository<Project>,
    @InjectRepository(ProjectActivity) private readonly activities: Repository<ProjectActivity>,
    @InjectRepository(ProjectSimulation) private readonly simulations: Repository<ProjectSimulation>,
    @InjectRepository(SimulationReport) private readonly reports: Repository<SimulationReport>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly customers: CustomersService,
    private readonly notifications: NotificationsService,
    private readonly cache: AppCacheService,
  ) {}

  /** Shared by list and export/dashboard: applies the row-ownership lock. */
  buildQuery(user: AuthUser, filters: { ownerId?: number; stage?: string; search?: string } = {}) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.customer', 'customer')
      .leftJoinAndSelect('customer.pics', 'pics')
      .leftJoinAndSelect('p.simulations', 'simulations')
      .leftJoinAndSelect('simulations.reports', 'reports')
      .leftJoin('simulations.assignedTo', 'simAssignee')
      .addSelect(['simAssignee.id', 'simAssignee.fullName'])
      .leftJoin('p.owner', 'owner')
      .addSelect(['owner.id', 'owner.fullName']);
    const scope = ownerScope(user, filters.ownerId);
    if (scope !== undefined) qb.andWhere('p.ownerId = :scope', { scope });
    if (filters.stage) qb.andWhere('p.stage = :stage', { stage: filters.stage });
    if (filters.search) {
      qb.andWhere('(p.projectName ILIKE :s OR customer.companyName ILIKE :s OR p.projectCode ILIKE :s)', {
        s: `%${filters.search}%`,
      });
    }
    return qb.orderBy('p.updatedAt', 'DESC').addOrderBy('pics.picOrder', 'ASC').addOrderBy('simulations.simulationNumber', 'ASC').addOrderBy('reports.version', 'ASC');
  }

  findAll(user: AuthUser, filters: { ownerId?: number; stage?: string; search?: string }) {
    const cacheKey = `list:${user.role}:${user.id}:owner=${filters.ownerId ?? 'all'}:stage=${filters.stage ?? 'all'}:q=${(filters.search ?? '').trim().toLowerCase()}`;
    return this.cache.getOrSet('projects', cacheKey, () => this.buildQuery(user, filters).getMany());
  }

  async findOne(user: AuthUser, id: string) {
    const project = await this.buildQuery({ ...user, role: 'SUPER_ADMIN' }).andWhere('p.id = :id', { id }).getOne();
    if (!project) throw new NotFoundException('Project not found');
    if (user.role === 'BD' && project.ownerId !== user.id) throw new ForbiddenException();
    const activities = await this.activities.find({
      where: { projectId: id },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });
    return {
      ...project,
      activities: activities.map((a) => ({ ...a, user: { id: a.user.id, fullName: a.user.fullName } })),
    };
  }

  private validateStage(stage: string, lostReason: string | null | undefined) {
    if ((stage === 'Unsuccessful' || stage === 'Closed Lost') && !lostReason?.trim()) {
      throw new BadRequestException('lostReason is required when stage is Unsuccessful');
    }
  }

  private async nextUniqueCode(customerCode: string | null | undefined, ownerFullName?: string | null): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateProjectCode(customerCode, ownerFullName);
      if (!(await this.repo.exists({ where: { projectCode: code } }))) {
        return code;
      }
    }
    return generateProjectCode(customerCode, ownerFullName);
  }

  async create(user: AuthUser, dto: CreateProjectDto) {
    const customer = await this.customers.getOwned(user, dto.customerId);
    const stage = dto.stage ?? 'Lead / Inquiry';
    this.validateStage(stage, dto.lostReason);

    const owner = await this.users.findOne({ where: { id: customer.ownerId } });
    const projectCode = await this.nextUniqueCode(customer.customerCode, owner?.fullName);

    const saved = await this.repo.save(
      this.repo.create({
        projectCode,
        customerId: customer.id,
        ownerId: customer.ownerId,
        projectName: dto.projectName,
        siteLocation: dto.siteLocation,
        productsOffered: dto.productsOffered,
        projectValue: dto.projectValue,
        startDate: dto.startDate ?? null,
        estimatedCompletionDate: dto.estimatedCompletionDate ?? null,
        stage,
        progressPercentage: dto.progressPercentage ?? STAGE_PROGRESS[stage as Stage],
        progressRemark: dto.progressRemark ?? null,
        lostReason: dto.lostReason ?? null,
        nextFollowUpDate: dto.nextFollowUpDate ?? null,
      }),
    );

    if (dto.simulationCount && dto.simulationCount > 0) {
      await this.syncSimulations(saved.id, dto.simulationCount, dto.simulationTitles);
    }
    await this.cache.invalidate('projects', 'customers', 'dashboard');
    const createdProject = await this.findOne(user, saved.id);
    const bdName = createdProject.owner?.fullName || 'BD';
    await this.notifications.notifyRole(
      'IOT',
      'New Project Added',
      `${bdName} added "${dto.projectName}" (${dto.simulationCount ?? 0} simulations).`,
      saved.id,
    );
    return createdProject;
  }

  async update(user: AuthUser, id: string, dto: UpdateProjectDto) {
    const project = await this.findOne(user, id);
    const stageChanged = dto.stage !== undefined && dto.stage !== project.stage;
    const stage = dto.stage ?? project.stage;
    const lostReason = dto.lostReason ?? project.lostReason;
    this.validateStage(stage, lostReason);
    const patch: Partial<Project> = {
      projectName: dto.projectName,
      siteLocation: dto.siteLocation,
      productsOffered: dto.productsOffered,
      projectValue: dto.projectValue,
      startDate: dto.startDate,
      estimatedCompletionDate: dto.estimatedCompletionDate,
      nextFollowUpDate: dto.nextFollowUpDate,
      stage,
      lostReason: stage === 'Unsuccessful' || stage === 'Closed Lost' ? lostReason : null,
      progressPercentage:
        dto.progressPercentage ?? (stageChanged ? STAGE_PROGRESS[stage as Stage] : project.progressPercentage),
      progressRemark: dto.progressRemark,
    };
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(clean).length > 0) {
      await this.repo.update(id, clean);
    }
    if (dto.simulationCount !== undefined) {
      await this.syncSimulations(id, dto.simulationCount);
    }
    await this.cache.invalidate('projects', 'customers', 'dashboard');
    return this.findOne(user, id);
  }

  async remove(user: AuthUser, id: string) {
    await this.findOne(user, id);
    await this.repo.delete(id);
    await this.cache.invalidate('projects', 'customers', 'dashboard');
    return { deleted: true };
  }

  async addActivity(user: AuthUser, id: string, remarks: string) {
    const project = await this.findOne(user, id);
    const saved = await this.activities.save(
      this.activities.create({ projectId: id, userId: user.id, remarks, stageSnapshot: project.stage }),
    );
    await this.cache.invalidate('projects', 'dashboard');
    const full = await this.activities.findOneOrFail({ where: { id: saved.id }, relations: { user: true } });
    return { ...full, user: { id: full.user.id, fullName: full.user.fullName } };
  }

  private async syncSimulations(projectId: string, targetCount: number, titles?: string[]) {
    const existing = await this.simulations.find({
      where: { projectId },
      order: { simulationNumber: 'ASC' },
    });
    if (targetCount > existing.length) {
      const toAdd: ProjectSimulation[] = [];
      for (let i = existing.length + 1; i <= targetCount; i++) {
        toAdd.push(
          this.simulations.create({
            projectId,
            simulationNumber: i,
            title: titles?.[i - 1]?.trim() || `Simulation ${i}`,
            status: 'INCOMPLETE',
            assignedToId: null,
          }),
        );
      }
      await this.simulations.save(toAdd);
    } else if (targetCount < existing.length) {
      const toRemove = existing.slice(targetCount);
      const hasClaimed = toRemove.some((s) => s.status !== 'INCOMPLETE');
      if (hasClaimed) {
        throw new BadRequestException('Cannot reduce simulation count below already claimed or completed simulations');
      }
      if (toRemove.length > 0) {
        await this.simulations.remove(toRemove);
      }
    }
  }

  findForIot(search?: string) {
    const cacheKey = `iot:q=${(search ?? '').trim().toLowerCase()}`;
    return this.cache.getOrSet('projects', cacheKey, () => {
      const qb = this.repo
        .createQueryBuilder('p')
        .innerJoinAndSelect('p.simulations', 'simulations')
        .leftJoinAndSelect('simulations.reports', 'reports')
        .leftJoinAndSelect('p.customer', 'customer')
        .leftJoin('p.owner', 'owner')
        .addSelect(['owner.id', 'owner.fullName'])
        .leftJoin('simulations.assignedTo', 'simAssignee')
        .addSelect(['simAssignee.id', 'simAssignee.fullName']);
      if (search) {
        qb.andWhere('(p.projectName ILIKE :s OR customer.companyName ILIKE :s OR p.projectCode ILIKE :s)', {
          s: `%${search}%`,
        });
      }
      return qb
        .orderBy('p.updatedAt', 'DESC')
        .addOrderBy('simulations.simulationNumber', 'ASC')
        .addOrderBy('reports.version', 'ASC')
        .getMany();
    });
  }

  async claimSimulation(user: AuthUser, simId: number) {
    const sim = await this.simulations.findOne({ where: { id: simId } });
    if (!sim) throw new NotFoundException('Simulation not found');
    if (sim.status !== 'INCOMPLETE' || sim.assignedToId !== null) {
      throw new BadRequestException('Simulation is already taken or completed');
    }
    await this.simulations.update(simId, {
      status: 'PENDING',
      assignedToId: user.id,
      claimedAt: new Date(),
    });
    await this.cache.invalidate('projects', 'dashboard');
    return this.simulations.findOne({ where: { id: simId }, relations: { assignedTo: true } });
  }

  async cancelSimulation(user: AuthUser, simId: number) {
    const sim = await this.simulations.findOne({ where: { id: simId } });
    if (!sim) throw new NotFoundException('Simulation not found');
    if (sim.status !== 'PENDING') {
      throw new BadRequestException('Only pending simulations can be cancelled');
    }
    if (user.role !== 'SUPER_ADMIN' && sim.assignedToId !== user.id) {
      throw new ForbiddenException('You can only cancel your own simulation');
    }
    await this.simulations.update(simId, {
      status: 'INCOMPLETE',
      assignedToId: null,
      claimedAt: null,
    });
    await this.cache.invalidate('projects', 'dashboard');
    return this.simulations.findOne({ where: { id: simId }, relations: { assignedTo: true } });
  }

  async uploadDrawing(user: AuthUser, simId: number, file: { originalname: string; path: string }, description?: string) {
    const sim = await this.simulations.findOne({ where: { id: simId }, relations: { project: true } });
    if (!sim) throw new NotFoundException('Simulation not found');
    if (user.role === 'BD' && sim.project?.ownerId !== user.id) {
      throw new ForbiddenException('You can only upload drawings to your own projects');
    }
    await this.simulations.update(simId, {
      drawingFileName: file.originalname,
      drawingFilePath: file.path,
      drawingDescription: description?.trim() || null,
    });
    await this.cache.invalidate('projects');
    return this.simulations.findOne({ where: { id: simId }, relations: { assignedTo: true, reports: true } });
  }

  async getDrawingFile(simId: number) {
    const sim = await this.simulations.findOne({ where: { id: simId } });
    if (!sim || !sim.drawingFilePath || !sim.drawingFileName) {
      throw new NotFoundException('Drawing file not found');
    }
    return { fileName: sim.drawingFileName, filePath: sim.drawingFilePath };
  }

  async completeSimulation(
    user: AuthUser,
    simId: number,
    file?: { originalname: string; path: string; mimetype?: string },
    description?: string,
  ) {
    const sim = await this.simulations.findOne({ where: { id: simId }, relations: { project: true } });
    if (!sim) throw new NotFoundException('Simulation not found');
    if (sim.status !== 'PENDING') {
      throw new BadRequestException('Only pending simulations can be marked completed');
    }
    if (user.role !== 'SUPER_ADMIN' && sim.assignedToId !== user.id) {
      throw new ForbiddenException('You can only complete your own simulation');
    }
    if (!file) {
      throw new BadRequestException('A PDF report is required to complete the simulation');
    }
    await this.reports.save(
      this.reports.create({
        simulationId: simId,
        version: 0,
        label: `Simulation Report ${sim.simulationNumber}`,
        fileName: file.originalname,
        filePath: file.path,
        description: description?.trim() || null,
        uploadedById: user.id,
      }),
    );
    await this.simulations.update(simId, {
      status: 'COMPLETED',
      completedAt: new Date(),
    });
    await this.cache.invalidate('projects', 'dashboard');
    return this.simulations.findOne({ where: { id: simId }, relations: { assignedTo: true, reports: true } });
  }

  async reviseSimulation(
    user: AuthUser,
    simId: number,
    file?: { originalname: string; path: string; mimetype?: string },
    description?: string,
  ) {
    const sim = await this.simulations.findOne({ where: { id: simId }, relations: { reports: true, project: true } });
    if (!sim) throw new NotFoundException('Simulation not found');
    if (sim.status !== 'COMPLETED') {
      throw new BadRequestException('Only completed simulations can be revised');
    }
    if (user.role !== 'SUPER_ADMIN' && sim.assignedToId !== user.id) {
      throw new ForbiddenException('You can only revise your own simulation');
    }
    if (!file) {
      throw new BadRequestException('A PDF report is required for revision');
    }
    const maxVersion = (sim.reports ?? []).reduce((m, r) => Math.max(m, r.version), 0);
    const nextVersion = maxVersion + 1;
    await this.reports.save(
      this.reports.create({
        simulationId: simId,
        version: nextVersion,
        label: `Revise ${nextVersion}`,
        fileName: file.originalname,
        filePath: file.path,
        description: description?.trim() || null,
        uploadedById: user.id,
      }),
    );
    await this.cache.invalidate('projects');
    return this.simulations.findOne({ where: { id: simId }, relations: { assignedTo: true, reports: true } });
  }

  async getReportFile(reportId: number) {
    const report = await this.reports.findOne({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found');
    return { fileName: report.fileName, filePath: report.filePath };
  }

  getIotProfileStats(userId: number) {
    return this.cache.getOrSet('projects', `iot-stats:${userId}`, () => this.fetchIotProfileStats(userId));
  }

  private async fetchIotProfileStats(userId: number) {
    const sims = await this.simulations
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.project', 'project')
      .leftJoinAndSelect('project.customer', 'customer')
      .leftJoin('project.owner', 'owner')
      .addSelect(['owner.id', 'owner.fullName'])
      .where('s.assignedToId = :userId', { userId })
      .orderBy('s.updatedAt', 'DESC')
      .getMany();

    const mapSim = (s: ProjectSimulation) => ({
      id: s.id,
      title: s.title,
      status: s.status,
      claimedAt: s.claimedAt,
      completedAt: s.completedAt,
      projectName: s.project?.projectName ?? '',
      projectCode: s.project?.projectCode ?? '',
      customerName: s.project?.customer?.companyName ?? '',
      bdName: s.project?.owner?.fullName ?? '',
    });

    const completedSimulations = sims.filter((s) => s.status === 'COMPLETED').map(mapSim);
    const pendingSimulations = sims.filter((s) => s.status === 'PENDING').map(mapSim);

    return {
      completedCount: completedSimulations.length,
      pendingCount: pendingSimulations.length,
      completedSimulations,
      pendingSimulations,
    };
  }
}
