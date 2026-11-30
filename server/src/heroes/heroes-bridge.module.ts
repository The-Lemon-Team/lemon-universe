import { Module } from '@nestjs/common';
import { HeroesBridgeService } from './heroes-bridge.service';

@Module({
  providers: [HeroesBridgeService],
  exports: [HeroesBridgeService],
})
export class HeroesBridgeModule {}
