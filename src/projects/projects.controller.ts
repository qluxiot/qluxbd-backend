import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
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
import { isAbsolute, extname, join } from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { diskStorage } = require('multer') as {
  diskStorage: (opts: {
    destination: string;
    filename: (req: unknown, file: { originalname: string }, cb: (err: Error | null, name: string) => void) => void;
  }) => unknown;
};
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import type { AuthUser } from '../auth/auth.guards';
import { CreateActivityDto, CreateProjectDto, UpdateProjectDto } from './projects.dto';
import { ProjectsService } from './projects.service';

// UPLOAD_DIR must point to persistent storage in production (e.g. a Render disk mount).
const configuredDir = process.env.UPLOAD_DIR;
const uploadDir = configuredDir
  ? isAbsolute(configuredDir)
    ? configuredDir
    : join(process.cwd(), configuredDir)
  : join(process.cwd(), 'uploads');
mkdirSync(uploadDir, { recursive: true });
const simStorage = diskStorage({
  destination: uploadDir,
  filename: (_req: unknown, file: { originalname: string }, cb: (err: Error | null, name: string) => void) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${extname(file.originalname)}`);
  },
});

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) { }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('ownerId') ownerId?: string,
    @Query('stage') stage?: string,
    @Query('search') search?: string,
  ) {
    return this.projects.findAll(user, { ownerId: ownerId ? Number(ownerId) : undefined, stage, search });
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Get('iot')
  findForIot(@Query('search') search?: string) {
    return this.projects.findForIot(search);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Get('iot/stats')
  getIotStats(@CurrentUser() user: AuthUser) {
    return this.projects.getIotProfileStats(user.id);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Post('simulations/:simId/claim')
  claimSimulation(@CurrentUser() user: AuthUser, @Param('simId', ParseIntPipe) simId: number) {
    return this.projects.claimSimulation(user, simId);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Post('simulations/:simId/cancel')
  cancelSimulation(@CurrentUser() user: AuthUser, @Param('simId', ParseIntPipe) simId: number) {
    return this.projects.cancelSimulation(user, simId);
  }

  @Roles('BD', 'SUPER_ADMIN')
  @Post('simulations/:simId/drawing')
  @UseInterceptors(FileInterceptor('file', { storage: simStorage }))
  uploadDrawing(
    @CurrentUser() user: AuthUser,
    @Param('simId', ParseIntPipe) simId: number,
    @UploadedFile() file: { originalname: string; path: string; mimetype?: string },
    @Body('description') description?: string,
  ) {
    return this.projects.uploadDrawing(user, simId, file, description);
  }

  @Get('simulations/:simId/drawing')
  async downloadDrawing(@Param('simId', ParseIntPipe) simId: number, @Res() res: Response) {
    const { fileName, filePath } = await this.projects.getDrawingFile(simId);
    return res.download(filePath, fileName);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Post('simulations/:simId/complete')
  @UseInterceptors(FileInterceptor('file', { storage: simStorage }))
  completeSimulation(
    @CurrentUser() user: AuthUser,
    @Param('simId', ParseIntPipe) simId: number,
    @UploadedFile() file?: { originalname: string; path: string; mimetype?: string },
    @Body('description') description?: string,
  ) {
    return this.projects.completeSimulation(user, simId, file, description);
  }

  @Roles('IOT', 'SUPER_ADMIN')
  @Post('simulations/:simId/revise')
  @UseInterceptors(FileInterceptor('file', { storage: simStorage }))
  reviseSimulation(
    @CurrentUser() user: AuthUser,
    @Param('simId', ParseIntPipe) simId: number,
    @UploadedFile() file?: { originalname: string; path: string; mimetype?: string },
    @Body('description') description?: string,
  ) {
    return this.projects.reviseSimulation(user, simId, file, description);
  }

  @Get('simulations/reports/:reportId/download')
  async downloadReport(@Param('reportId', ParseIntPipe) reportId: number, @Res() res: Response) {
    const { fileName, filePath } = await this.projects.getReportFile(reportId);
    return res.download(filePath, fileName);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.findOne(user, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto) {
    return this.projects.create(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProjectDto) {
    return this.projects.update(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.remove(user, id);
  }

  @Post(':id/activities')
  addActivity(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateActivityDto) {
    return this.projects.addActivity(user, id, dto.remarks);
  }
}
