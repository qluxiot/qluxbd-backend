import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import ExcelJS from 'exceljs';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { AppCacheService } from '../common/app-cache.service';
import { WON_STAGES } from '../common/stages';
import { Customer } from '../customers/customer.entity';
import { ProjectSimulation } from '../projects/project-simulation.entity';
import { Project } from '../projects/project.entity';
import { ProjectsService } from '../projects/projects.service';
import { User } from '../users/user.entity';

const todayMY = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
const isActive = (p: Project) => p.stage !== 'Unsuccessful' && p.stage !== 'Closed Lost' && p.stage !== 'Completed';
const isOverdue = (p: Project, today: string) =>
  isActive(p) && !!p.nextFollowUpDate && p.nextFollowUpDate < today;
const isDue = (p: Project, today: string) =>
  isActive(p) && !!p.nextFollowUpDate && p.nextFollowUpDate <= today;
const sum = (ps: Project[]) => ps.reduce((a, p) => a + p.projectValue, 0);

const DASHBOARD_TTL_MS = 3 * 60 * 1000;

@Injectable()
export class DashboardService {
  constructor(
    private readonly projects: ProjectsService,
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ProjectSimulation) private readonly simulations: Repository<ProjectSimulation>,
    private readonly cache: AppCacheService,
  ) {}

  summary(user: AuthUser, ownerId?: number) {
    const cacheKey = `summary:${user.role}:${user.id}:owner=${ownerId ?? 'all'}`;
    return this.cache.getOrSet('dashboard', cacheKey, () => this.computeSummary(user, ownerId), DASHBOARD_TTL_MS);
  }

  private async computeSummary(user: AuthUser, ownerId?: number) {
    const list = await this.projects.findAll(user, { ownerId });
    const today = todayMY();
    const followUps = list
      .filter((p) => isDue(p, today))
      .sort((a, b) => (a.nextFollowUpDate ?? '').localeCompare(b.nextFollowUpDate ?? ''));
    const result: Record<string, unknown> = {
      pipelineValue: sum(list.filter(isActive)),
      closedWonValue: sum(list.filter((p) => WON_STAGES.includes(p.stage as never))),
      activeProjects: list.filter(isActive).length,
      followUpsDue: followUps.length,
      followUps,
    };
    if (user.role === 'SUPER_ADMIN') {
      const all = ownerId ? list : await this.projects.findAll(user, {});
      const owners = await this.users.find({ where: { isActive: true }, order: { fullName: 'ASC' } });
      const counts = await this.customers
        .createQueryBuilder('c')
        .select('c.ownerId', 'ownerId')
        .addSelect('COUNT(*)', 'count')
        .groupBy('c.ownerId')
        .getRawMany<{ ownerId: number; count: string }>();
      const countMap = new Map(counts.map((c) => [Number(c.ownerId), Number(c.count)]));
      result.leaderboard = owners
        .filter((o) => o.role === 'BD')
        .map((o) => {
          const mine = all.filter((p) => p.ownerId === o.id);
          return {
            userId: o.id,
            fullName: o.fullName,
            totalCustomers: countMap.get(o.id) ?? 0,
            activeProjects: mine.filter(isActive).length,
            pipelineValue: sum(mine.filter(isActive)),
            closedWonValue: sum(mine.filter((p) => WON_STAGES.includes(p.stage as never))),
            overdueFollowUps: mine.filter((p) => isOverdue(p, today)).length,
          };
        });

      const allSims = await this.simulations.find();
      result.iotSummary = {
        total: allSims.length,
        incomplete: allSims.filter((s) => s.status === 'INCOMPLETE').length,
        pending: allSims.filter((s) => s.status === 'PENDING').length,
        completed: allSims.filter((s) => s.status === 'COMPLETED').length,
      };
      result.iotLeaderboard = owners
        .filter((o) => o.role === 'IOT')
        .map((o) => {
          const mine = allSims.filter((s) => s.assignedToId === o.id);
          return {
            userId: o.id,
            fullName: o.fullName,
            pendingCount: mine.filter((s) => s.status === 'PENDING').length,
            completedCount: mine.filter((s) => s.status === 'COMPLETED').length,
          };
        });
    }
    return result;
  }

  async exportXlsx(user: AuthUser, ownerId?: number) {
    const list = await this.projects.findAll(user, { ownerId });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Projects');
    ws.columns = [
      { header: 'Project Code', key: 'code', width: 14 },
      { header: 'Project Name', key: 'name', width: 32 },
      { header: 'Customer', key: 'customer', width: 30 },
      { header: 'BD Owner', key: 'owner', width: 20 },
      { header: 'Site Location', key: 'site', width: 30 },
      { header: 'Products', key: 'products', width: 30 },
      { header: 'Value (MYR)', key: 'value', width: 16 },
      { header: 'Stage', key: 'stage', width: 28 },
      { header: 'Progress %', key: 'progress', width: 12 },
      { header: 'Start Date', key: 'start', width: 14 },
      { header: 'Est. Completion', key: 'eta', width: 16 },
      { header: 'Next Follow-up', key: 'follow', width: 16 },
      { header: 'Lost Reason', key: 'lost', width: 30 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.getColumn('value').numFmt = '#,##0.00';
    for (const p of list) {
      ws.addRow({
        code: p.projectCode,
        name: p.projectName,
        customer: p.customer?.companyName,
        owner: p.owner?.fullName,
        site: p.siteLocation,
        products: p.productsOffered.join(', '),
        value: p.projectValue,
        stage: p.stage,
        progress: p.progressPercentage,
        start: p.startDate,
        eta: p.estimatedCompletionDate,
        follow: p.nextFollowUpDate,
        lost: p.lostReason,
      });
    }
    return Buffer.from(await wb.xlsx.writeBuffer());
  }
}
