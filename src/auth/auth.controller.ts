import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { UsersService } from '../users/users.service';
import { CurrentUser, JwtAuthGuard } from './auth.guards';
import type { AuthUser } from './auth.guards';
import { AuthService } from './auth.service';

class LoginDto {
  @IsString() email: string;
  @IsString() password: string;00
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.findOne(user.id);
  }
}

