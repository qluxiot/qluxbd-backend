import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role, User } from './user.entity';

export interface CreateUserInput {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  findAll() {
    return this.repo.find({ order: { id: 'ASC' } });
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
      .where('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();
  }

  async create(input: CreateUserInput) {
    if (await this.repo.exists({ where: { email: input.email.toLowerCase() } })) {
      throw new ConflictException('Email already in use');
    }
    const user = this.repo.create({
      fullName: input.fullName,
      email: input.email.toLowerCase(),
      role: input.role,
      passwordHash: await bcrypt.hash(input.password, 10),
    });
    const saved = await this.repo.save(user);
    return this.findOne(saved.id);
  }

  async update(id: number, patch: { fullName?: string; role?: Role; isActive?: boolean; password?: string }) {
    const user = await this.findOne(id);
    if (patch.fullName !== undefined) user.fullName = patch.fullName;
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    if (patch.password) user.passwordHash = await bcrypt.hash(patch.password, 10);
    await this.repo.save(user);
    return this.findOne(id);
  }

  count() {
    return this.repo.count();
  }
}
