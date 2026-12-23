import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role, User } from '../users/user.entity';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification) private readonly repo: Repository<Notification>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async notifyUser(userId: number, title: string, message: string, projectId?: number) {
    await this.repo.save(this.repo.create({ userId, title, message, projectId: projectId ?? null, isRead: false }));
  }

  async notifyRole(role: Role, title: string, message: string, projectId?: number) {
    const targets = await this.users.find({ where: { role, isActive: true } });
    if (targets.length === 0) return;
    await this.repo.save(
      targets.map((u) => this.repo.create({ userId: u.id, title, message, projectId: projectId ?? null, isRead: false })),
    );
  }

  async listForUser(userId: number) {
    const items = await this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    const unreadCount = items.filter((n) => !n.isRead).length;
    return { items, unreadCount };
  }

  async markRead(userId: number, id: number) {
    await this.repo.update({ id, userId }, { isRead: true });
    return { ok: true };
  }

  async markAllRead(userId: number) {
    await this.repo.update({ userId, isRead: false }, { isRead: true });
    return { ok: true };
  }
}
