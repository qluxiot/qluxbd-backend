import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { AppCacheService } from '../common/app-cache.service';
import { ownerScope } from '../common/scope';
import { generateCustomerCode } from '../projects/project-code';
import { Project } from '../projects/project.entity';
import { User } from '../users/user.entity';
import { Customer } from './customer.entity';
import { CustomerPic } from './customer-pic.entity';
import { CreateCustomerDto, PicDto, UpdateCustomerDto } from './customers.dto';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private readonly repo: Repository<Customer>,
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly ds: DataSource,
    private readonly cache: AppCacheService,
  ) {}

  private toPics(pics: PicDto[]) {
    return pics.map((p, i) => Object.assign(new CustomerPic(), { ...p, designation: p.designation ?? null, picOrder: i + 1 }));
  }

  findAll(user: AuthUser, search?: string, ownerId?: number) {
    const cacheKey = `list:${user.role}:${user.id}:owner=${ownerId ?? 'all'}:q=${(search ?? '').trim().toLowerCase()}`;
    return this.cache.getOrSet('customers', cacheKey, () => this.fetchAll(user, search, ownerId));
  }

  private async fetchAll(user: AuthUser, search?: string, ownerId?: number) {
    const qb = this.repo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.pics', 'pics')
      .leftJoin('c.owner', 'owner')
      .addSelect(['owner.id', 'owner.fullName'])
      .orderBy('c.updatedAt', 'DESC')
      .addOrderBy('pics.picOrder', 'ASC');
    const scope = ownerScope(user, ownerId);
    if (scope !== undefined) qb.andWhere('c.ownerId = :scope', { scope });
    if (search) {
      qb.andWhere('(c.companyName ILIKE :s OR c.customerCode ILIKE :s)', { s: `%${search}%` });
    }
    const customers = await qb.getMany();
    const ids = customers.map((c) => c.id);
    const totals = ids.length
      ? await this.projects
          .createQueryBuilder('p')
          .select('p.customerId', 'customerId')
          .addSelect('COUNT(*)', 'count')
          .addSelect('COALESCE(SUM(p.projectValue), 0)', 'total')
          .where('p.customerId IN (:...ids)', { ids })
          .groupBy('p.customerId')
          .getRawMany<{ customerId: string; count: string; total: string }>()
      : [];
    const map = new Map(totals.map((t) => [String(t.customerId), t]));
    return customers.map((c) => ({
      ...c,
      projectCount: Number(map.get(c.id)?.count ?? 0),
      totalValue: Number(map.get(c.id)?.total ?? 0),
    }));
  }

  /** Loads a customer the user may access, or throws. */
  async getOwned(user: AuthUser, id: string) {
    const customer = await this.repo.findOne({ where: { id }, relations: { pics: true } });
    if (!customer) throw new NotFoundException('Customer not found');
    if (user.role === 'BD' && customer.ownerId !== user.id) throw new ForbiddenException();
    return customer;
  }

  private async nextUniqueCode(ownerFullName?: string | null): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCustomerCode(ownerFullName);
      if (!(await this.repo.exists({ where: { customerCode: code } }))) {
        return code;
      }
    }
    return generateCustomerCode(ownerFullName);
  }

  async create(user: AuthUser, dto: CreateCustomerDto) {
    const ownerId = user.role === 'SUPER_ADMIN' && dto.ownerId ? dto.ownerId : user.id;
    const owner = await this.users.findOne({ where: { id: ownerId } });
    const customerCode = await this.nextUniqueCode(owner?.fullName);

    const id = await this.ds.transaction(async (m) => {
      const saved = await m.save(
        Object.assign(new Customer(), {
          customerCode,
          companyName: dto.companyName,
          address: dto.address,
          stateRegion: dto.stateRegion ?? null,
          customerType: dto.customerType ?? null,
          remarks: dto.remarks ?? null,
          ownerId,
          pics: this.toPics(dto.pics),
        }),
      );
      return saved.id;
    });
    await this.cache.invalidate('customers', 'projects', 'dashboard');
    return this.getOwned(user, id);
  }

  async update(user: AuthUser, id: string, dto: UpdateCustomerDto) {
    const customer = await this.getOwned(user, id);
    await this.ds.transaction(async (m) => {
      if (dto.companyName !== undefined) customer.companyName = dto.companyName;
      if (dto.address !== undefined) customer.address = dto.address;
      if (dto.stateRegion !== undefined) customer.stateRegion = dto.stateRegion;
      if (dto.customerType !== undefined) customer.customerType = dto.customerType;
      if (dto.remarks !== undefined) customer.remarks = dto.remarks;
      if (user.role === 'SUPER_ADMIN' && dto.ownerId) customer.ownerId = dto.ownerId;
      const { pics: _old, ...rest } = customer;
      await m.save(Customer, rest as Customer);
      if (dto.pics) {
        await m.delete(CustomerPic, { customerId: id });
        await m.save(this.toPics(dto.pics).map((p) => Object.assign(p, { customerId: id })));
      }
    });
    await this.cache.invalidate('customers', 'projects', 'dashboard');
    return this.getOwned(user, id);
  }

  async remove(user: AuthUser, id: string) {
    await this.getOwned(user, id);
    await this.repo.delete(id);
    await this.cache.invalidate('customers', 'projects', 'dashboard');
    return { deleted: true };
  }
}
