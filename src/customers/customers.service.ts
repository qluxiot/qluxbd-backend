import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth.guards';
import { ownerScope } from '../common/scope';
import { Project } from '../projects/project.entity';
import { Customer } from './customer.entity';
import { CustomerPic } from './customer-pic.entity';
import { CreateCustomerDto, PicDto, UpdateCustomerDto } from './customers.dto';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private readonly repo: Repository<Customer>,
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    private readonly ds: DataSource,
  ) {}

  private toPics(pics: PicDto[]) {
    return pics.map((p, i) => Object.assign(new CustomerPic(), { ...p, designation: p.designation ?? null, picOrder: i + 1 }));
  }

  async findAll(user: AuthUser, search?: string, ownerId?: number) {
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
          .getRawMany<{ customerId: number; count: string; total: string }>()
      : [];
    const map = new Map(totals.map((t) => [Number(t.customerId), t]));
    return customers.map((c) => ({
      ...c,
      projectCount: Number(map.get(c.id)?.count ?? 0),
      totalValue: Number(map.get(c.id)?.total ?? 0),
    }));
  }

  /** Loads a customer the user may access, or throws. */
  async getOwned(user: AuthUser, id: number) {
    const customer = await this.repo.findOne({ where: { id }, relations: { pics: true } });
    if (!customer) throw new NotFoundException('Customer not found');
    if (user.role === 'BD' && customer.ownerId !== user.id) throw new ForbiddenException();
    return customer;
  }

  async create(user: AuthUser, dto: CreateCustomerDto) {
    const ownerId = user.role === 'SUPER_ADMIN' && dto.ownerId ? dto.ownerId : user.id;
    const id = await this.ds.transaction(async (m) => {
      const saved = await m.save(
        Object.assign(new Customer(), {
          customerCode: `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          companyName: dto.companyName,
          address: dto.address,
          stateRegion: dto.stateRegion ?? null,
          customerType: dto.customerType ?? null,
          remarks: dto.remarks ?? null,
          ownerId,
          pics: this.toPics(dto.pics),
        }),
      );
      await m.update(Customer, saved.id, { customerCode: `QLUX-C${String(saved.id).padStart(4, '0')}` });
      return saved.id;
    });
    return this.getOwned(user, id);
  }

  async update(user: AuthUser, id: number, dto: UpdateCustomerDto) {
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
    return this.getOwned(user, id);
  }

  async remove(user: AuthUser, id: number) {
    await this.getOwned(user, id);
    await this.repo.delete(id);
    return { deleted: true };
  }
}
