import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { AppCacheService } from '../common/app-cache.service';
import { Role, User } from './user.entity';

export interface CreateUserInput {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly cache: AppCacheService,
  ) {}

  findAll() {
    return this.cache.getOrSet('users', 'all', () => this.repo.find({ order: { id: 'ASC' } }));
  }

  async findOne(id: number) {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  findByEmailWithHash(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('LOWER(TRIM(u.email)) = LOWER(TRIM(:email))', { email })
      .getOne();
  }

  async create(input: CreateUserInput) {
    const email = input.email.trim().toLowerCase();
    if (await this.repo.exists({ where: { email } })) {
      throw new ConflictException('Email already in use');
    }
    const user = this.repo.create({
      fullName: input.fullName.trim(),
      email,
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, 10),
    });
    const saved = await this.repo.save(user);
    await this.cache.invalidate('users', 'dashboard');
    return this.findOne(saved.id);
  }

  async updateMe(
    id: number,
    patch: { fullName?: string; email?: string; currentPassword?: string; password?: string; avatarUrl?: string | null },
  ) {
    const user = await this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id })
      .getOne();
    if (!user) throw new NotFoundException('User not found');

    if (patch.password) {
      if (!patch.currentPassword) {
        throw new BadRequestException('Current password is required to set a new password');
      }
      const valid = await bcrypt.compare(patch.currentPassword, user.passwordHash);
      if (!valid) {
        throw new BadRequestException('Current password is incorrect');
      }
    }

    return this.update(id, {
      fullName: patch.fullName,
      email: patch.email,
      password: patch.password,
      avatarUrl: patch.avatarUrl,
    });
  }

  async update(
    id: number,
    patch: { fullName?: string; email?: string; role?: Role; isActive?: boolean; password?: string; avatarUrl?: string | null },
  ) {
    const user = await this.findOne(id);
    if (patch.fullName !== undefined) user.fullName = patch.fullName;
    if (patch.email !== undefined) {
      const normalized = patch.email.trim().toLowerCase();
      if (normalized !== user.email.toLowerCase()) {
        if (await this.repo.exists({ where: { email: normalized } })) {
          throw new ConflictException('Username/Email already in use');
        }
        user.email = normalized;
      }
    }
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    if (patch.password) user.passwordHash = await bcrypt.hash(patch.password, 10);
    await this.repo.save(user);
    await this.cache.invalidate('users', 'dashboard');
    return this.findOne(id);
  }

  count() {
    return this.repo.count();
  }
}
