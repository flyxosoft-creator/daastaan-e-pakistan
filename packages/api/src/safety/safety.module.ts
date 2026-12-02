import { Module } from '@nestjs/common';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';
import { SafetySchedulerService } from './safety-scheduler.service';

@Module({
  controllers: [SafetyController],
  providers: [SafetyService, SafetySchedulerService],
  exports: [SafetyService, SafetySchedulerService],
})
export class SafetyModule {}
