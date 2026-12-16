import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule implements OnModuleInit {
  constructor(
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  /** Seeds the first SUPER_ADMIN when the users table is empty. */
  async onModuleInit() {
    const email = this.config.get<string>('SEED_ADMIN_EMAIL');
    const password = this.config.get<string>('SEED_ADMIN_PASSWORD');
    if (!email || !password || (await this.users.count()) > 0) return;
    await this.users.create({ fullName: 'Super Admin', email, password, role: 'SUPER_ADMIN' });
    new Logger('Seed').log(`Created SUPER_ADMIN ${email}`);
  }
}

