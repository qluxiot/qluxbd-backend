import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, JwtAuthGuard, RolesGuard } from '../auth/auth.guards';
import type { AuthUser } from '../auth/auth.guards';
import { ownerScope } from '../common/scope';
import { DashboardService } from './dashboard.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query('ownerId') ownerId?: string) {
    return this.dashboard.summary(user, ownerId ? Number(ownerId) : undefined);
  }

  @Get('export')
  async export(@CurrentUser() user: AuthUser, @Res() res: Response, @Query('ownerId') ownerId?: string) {
    const buf = await this.dashboard.exportXlsx(user, ownerScope(user, ownerId ? Number(ownerId) : undefined));
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="qlux-projects-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    });
    res.send(buf);
  }
}
