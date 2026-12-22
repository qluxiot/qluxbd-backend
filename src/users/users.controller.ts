import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import type { AuthUser } from '../auth/auth.guards';
import { CreateUserDto, UpdateUserDto } from './users.dto';
import { UsersService } from './users.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthUser,
    @Body() dto: { fullName?: string; email?: string; currentPassword?: string; password?: string; avatarUrl?: string | null },
  ) {
    return this.users.updateMe(user.id, {
      fullName: dto.fullName,
      email: dto.email,
      currentPassword: dto.currentPassword,
      password: dto.password,
      avatarUrl: dto.avatarUrl,
    });
  }

  @Roles('SUPER_ADMIN')
  @Get()
  findAll() {
    return this.users.findAll();
  }

  @Roles('SUPER_ADMIN')
  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Roles('SUPER_ADMIN')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }
}
