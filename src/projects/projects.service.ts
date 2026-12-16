import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { ownerScope } from '../common/scope';
import { Stage, STAGE_PROGRESS } from '../common/stages';
import { CustomersService } from '../customers/customers.service';
import { ProjectActivity } from './project-activity.entity';
import { Project } from './project.entity';
import { CreateProjectDto, UpdateProjectDto } from './projects.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project) private readonly repo: Repository<Project>,
    @InjectRepository(ProjectActivity) private readonly activities: Repository<ProjectActivity>,
    private readonly customers: CustomersService,
  ) {}

  /** Shared by list and export/dashboard: applies the row-ownership lock. */
  buildQuery(user: AuthUser, filters: { ownerId?: number; stage?: string; search?: string } = {}) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.customer', 'customer')
      .leftJoinAndSelect('customer.pics', 'pics')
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
    return qb.orderBy('p.updatedAt', 'DESC').addOrderBy('pics.picOrder', 'ASC');
  }

  findAll(user: AuthUser, filters: { ownerId?: number; stage?: string; search?: string }) {
    return this.buildQuery(user, filters).getMany();
  }

  async findOne(user: AuthUser, id: number) {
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
    if (stage === 'Closed Lost' && !lostReason?.trim()) {
      throw new BadRequestException('lostReason is required when stage is Closed Lost');
    }
  }

  async create(user: AuthUser, dto: CreateProjectDto) {
    const customer = await this.customers.getOwned(user, dto.customerId);
    const stage = dto.stage ?? 'Lead / Inquiry';
    this.validateStage(stage, dto.lostReason);
    const saved = await this.repo.save(
      this.repo.create({
        projectCode: `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
        lostReason: dto.lostReason ?? null,
        nextFollowUpDate: dto.nextFollowUpDate ?? null,
      }),
    );
    await this.repo.update(saved.id, { projectCode: `QLUX-P${String(saved.id).padStart(4, '0')}` });
    return this.findOne(user, saved.id);
  }

  async update(user: AuthUser, id: number, dto: UpdateProjectDto) {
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
      lostReason: stage === 'Closed Lost' ? lostReason : null,
      progressPercentage:
        dto.progressPercentage ?? (stageChanged ? STAGE_PROGRESS[stage as Stage] : project.progressPercentage),
    };
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    await this.repo.update(id, clean);
    return this.findOne(user, id);
  }

  async remove(user: AuthUser, id: number) {
    await this.findOne(user, id);
    await this.repo.delete(id);
    return { deleted: true };
  }

  async addActivity(user: AuthUser, id: number, remarks: string) {
    const project = await this.findOne(user, id);
    const saved = await this.activities.save(
      this.activities.create({ projectId: id, userId: user.id, remarks, stageSnapshot: project.stage }),
    );
    const full = await this.activities.findOneOrFail({ where: { id: saved.id }, relations: { user: true } });
    return { ...full, user: { id: full.user.id, fullName: full.user.fullName } };
  }
}
