import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthContextMiddleware } from './auth/auth-context.middleware';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { FlowsModule } from './flows/flows.module';
import { HealthController } from './health/health.controller';
import { HeroesBridgeModule } from './heroes/heroes-bridge.module';
import { McpModule } from './mcp/mcp.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ProposalsModule } from './proposals/proposals.module';
import { SeasonsModule } from './seasons/seasons.module';
import { TimelinesModule } from './timelines/timelines.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    HeroesBridgeModule,
    ProfilesModule,
    FlowsModule,
    ProposalsModule,
    SeasonsModule,
    TimelinesModule,
    McpModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AuthContextMiddleware).forRoutes('*');
  }
}
