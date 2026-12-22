import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { User } from '../users/user.entity';
import { ChatMessage } from './chat-message.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatMessage) private readonly repo: Repository<ChatMessage>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async listUsers(meId: number) {
    return this.users
      .createQueryBuilder('u')
      .select(['u.id', 'u.fullName', 'u.role', 'u.avatarUrl'])
      .where('u.isActive = true AND u.id != :meId', { meId })
      .orderBy('u.fullName', 'ASC')
      .getMany();
  }

  async list(meId: number, peerId?: number) {
    if (!peerId) return [];
    return this.repo
      .createQueryBuilder('m')
      .leftJoin('m.sender', 'sender')
      .addSelect(['sender.id', 'sender.fullName', 'sender.role', 'sender.avatarUrl'])
      .where(
        '(m.senderId = :meId AND m.recipientId = :peerId) OR (m.senderId = :peerId AND m.recipientId = :meId)',
        { meId, peerId },
      )
      .orderBy('m.createdAt', 'ASC')
      .take(200)
      .getMany();
  }

  async send(user: AuthUser, recipientId: number, content: string) {
    const trimmed = content?.trim();
    if (!trimmed) throw new BadRequestException('Message cannot be empty');
    if (!recipientId) throw new BadRequestException('Recipient is required');
    const saved = await this.repo.save(
      this.repo.create({ senderId: user.id, recipientId, content: trimmed }),
    );
    return this.repo
      .createQueryBuilder('m')
      .leftJoin('m.sender', 'sender')
      .addSelect(['sender.id', 'sender.fullName', 'sender.role', 'sender.avatarUrl'])
      .where('m.id = :id', { id: saved.id })
      .getOne();
  }
}
