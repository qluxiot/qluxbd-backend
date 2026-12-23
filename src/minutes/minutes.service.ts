import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { MinuteMeeting, MinuteTeam } from './minute-meeting.entity';

@Injectable()
export class MinutesService {
  constructor(@InjectRepository(MinuteMeeting) private readonly repo: Repository<MinuteMeeting>) {}

  list(team?: MinuteTeam) {
    const qb = this.repo
      .createQueryBuilder('m')
      .leftJoin('m.createdBy', 'u')
      .addSelect(['u.id', 'u.fullName', 'u.role']);
    if (team) qb.where('m.team = :team', { team });
    return qb.orderBy('m.createdAt', 'DESC').getMany();
  }

  async createBd(
    user: AuthUser,
    body: { agenda: string; meetingDate?: string; venue?: string; discussions?: string; action?: string },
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
        createdById: user.id,
      }),
    );
    return this.repo.findOne({ where: { id: saved.id }, relations: { createdBy: true } });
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
    return this.repo.findOne({ where: { id: saved.id }, relations: { createdBy: true } });
  }

  async getFile(id: number) {
    const m = await this.repo.findOne({ where: { id } });
    if (!m || !m.filePath || !m.fileName) throw new NotFoundException('PDF file not found');
    return { fileName: m.fileName, filePath: m.filePath };
  }
}
