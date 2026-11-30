import { Module } from '@nestjs/common';
import { HeroesBridgeModule } from '../heroes/heroes-bridge.module';
import { ProposalsController } from './proposals.controller';
import { ProposalsService } from './proposals.service';

@Module({
  imports: [HeroesBridgeModule],
  controllers: [ProposalsController],
  providers: [ProposalsService],
  exports: [ProposalsService],
})
export class ProposalsModule {}
