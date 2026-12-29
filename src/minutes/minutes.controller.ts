import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import type { AuthUser } from '../auth/auth.guards';
import type { MinuteTeam } from './minute-meeting.entity';
import { MinutesService } from './minutes.service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { diskStorage } = require('multer') as {
  diskStorage: (opts: {
    destination: string;
    filename: (req: unknown, file: { originalname: string }, cb: (err: Error | null, name: string) => void) => void;
  }) => unknown;
};

const uploadDir = join(process.cwd(), 'uploads');
mkdirSync(uploadDir, { recursive: true });
const minuteStorage = diskStorage({
  destination: uploadDir,
  filename: (_req: unknown, file: { originalname: string }, cb: (err: Error | null, name: string) => void) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${extname(file.originalname)}`);
  },
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('minutes')
export class MinutesController {
  constructor(private readonly minutes: MinutesService) {}

  @Get()
  list(@Query('team') team?: MinuteTeam) {
    return this.minutes.list(team);
  }

  @Roles('BD', 'SUPER_ADMIN')
  @Post('bd')
  createBd(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      agenda: string;
      meetingDate?: string;
      venue?: string;
      discussions?: string;
      action?: string;
      customerType?: string;
      customerId?: string;
      projectId?: string;
    },
  ) {
    return this.minutes.createBd(user, body);
  }

  @Roles('BD', 'SUPER_ADMIN')
  @Patch('bd/:id')
  updateBd(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      agenda?: string;
      meetingDate?: string;
      venue?: string;
      discussions?: string;
      action?: string;
      customerType?: string;
      customerId?: string;
      projectId?: string;
    },
  ) {
    return this.minutes.updateBd(id, body);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Post('iot')
  @UseInterceptors(FileInterceptor('file', { storage: minuteStorage }))
  createIot(
    @CurrentUser() user: AuthUser,
    @Body('agenda') agenda: string,
    @UploadedFile() file?: { originalname: string; path: string; mimetype?: string },
  ) {
    return this.minutes.createIot(user, agenda, file);
  }

  @Get(':id/download')
  async download(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { fileName, filePath } = await this.minutes.getFile(id);
    return res.download(filePath, fileName);
  }
}
