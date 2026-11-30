import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { SeasonsBridgeController } from './seasons-bridge.controller';
import { SeasonsBridgeService } from './seasons-bridge.service';

@Module({
  controllers: [SeasonsBridgeController, MediaController],
  providers: [SeasonsBridgeService],
  exports: [SeasonsBridgeService],
})
export class SeasonsModule {}
