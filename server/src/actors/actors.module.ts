import { Module } from '@nestjs/common';
import { SeasonsModule } from '../seasons/seasons.module';
import { ActorsController } from './actors.controller';
import { ActorsShowcaseService } from './actors-showcase.service';
import { ActorsService } from './actors.service';

@Module({
  imports: [SeasonsModule],
  controllers: [ActorsController],
  providers: [ActorsService, ActorsShowcaseService],
  exports: [ActorsService, ActorsShowcaseService],
})
export class ActorsModule {}
