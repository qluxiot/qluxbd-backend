import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MinuteMeeting } from './minute-meeting.entity';
import { MinutesController } from './minutes.controller';
import { MinutesService } from './minutes.service';

@Module({
  imports: [TypeOrmModule.forFeature([MinuteMeeting])],
  controllers: [MinutesController],
  providers: [MinutesService],
})
export class MinutesModule {}
