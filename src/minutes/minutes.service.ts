import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { AppCacheService } from '../common/app-cache.service';
import { MinuteMeeting, MinuteTeam } from './minute-meeting.entity';

@Injectable()
export class MinutesService {
  constructor(
    @InjectRepository(MinuteMeeting) private readonly repo: Repository<MinuteMeeting>,
    private readonly cache: AppCacheService,
  ) {}

  list(team?: MinuteTeam) {
    return this.cache.getOrSet('minutes', `list:${team ?? 'all'}`, () => {
      const qb = this.repo
        .createQueryBuilder('m')
        .leftJoin('m.createdBy', 'u')
        .addSelect(['u.id', 'u.fullName', 'u.role']);
      if (team) qb.where('m.team = :team', { team });
      return qb.orderBy('m.createdAt', 'DESC').getMany();
    });
  }

  async createBd(
    user: AuthUser,
    body: {
      agenda: string;
      meetingDate?: string;
      venue?: string;
      discussions?: string;
      action?: string;
      customerType?: string;
      customerId?: string;
      projectId?: string;
    },
  ) {
    if (!body.agenda?.trim()) throw new BadRequestException('Agenda is required');
    const saved = await this.repo.save(
      this.repo.create({
        team: 'BD',
        agenda: body.agenda.trim(),
        meetingDate: body.meetingDate || null,
        venue: body.venue?.trim() || null,
        discussions: body.discussions?.trim() || null,
        action: body.action?.trim() || null,
        customerType: body.customerType || null,
        customerId: body.customerId?.trim() || null,
        projectId: body.projectId?.trim() || null,
        createdById: user.id,
      }),
    );
    await this.cache.invalidate('minutes');
    return this.repo.findOne({ where: { id: saved.id }, relations: { createdBy: true } });
  }

  async updateBd(
    id: number,
    body: {
      agenda?: string;
      meetingDate?: string;
      venue?: string;
      discussions?: string;
      action?: string;
      customerType?: string;
      customerId?: string;
      projectId?: string;
    },
  ) {
    const m = await this.repo.findOne({ where: { id } });
    if (!m) throw new NotFoundException('Minute meeting not found');
    if (body.agenda !== undefined) m.agenda = body.agenda.trim();
    if (body.meetingDate !== undefined) m.meetingDate = body.meetingDate || null;
    if (body.venue !== undefined) m.venue = body.venue?.trim() || null;
    if (body.discussions !== undefined) m.discussions = body.discussions?.trim() || null;
    if (body.action !== undefined) m.action = body.action?.trim() || null;
    if (body.customerType !== undefined) m.customerType = body.customerType || null;
    if (body.customerId !== undefined) m.customerId = body.customerId?.trim() || null;
    if (body.projectId !== undefined) m.projectId = body.projectId?.trim() || null;
    await this.repo.save(m);
    await this.cache.invalidate('minutes');
    return this.repo.findOne({ where: { id }, relations: { createdBy: true } });
  }

  async createIot(
    user: AuthUser,
    agenda: string,
    file?: { originalname: string; path: string; mimetype?: string },
  ) {
    if (!agenda?.trim()) throw new BadRequestException('Agenda is required');
    if (!file) throw new BadRequestException('A PDF file is required');
    const saved = await this.repo.save(
      this.repo.create({
        team: 'IOT',
        agenda: agenda.trim(),
        fileName: file.originalname,
        filePath: file.path,
        createdById: user.id,
      }),
    );
    await this.cache.invalidate('minutes');
    return this.repo.findOne({ where: { id: saved.id }, relations: { createdBy: true } });
  }

  async getFile(id: number) {
    const m = await this.repo.findOne({ where: { id } });
    if (!m || !m.filePath || !m.fileName) throw new NotFoundException('PDF file not found');
    return { fileName: m.fileName, filePath: m.filePath };
  }
}
