import { Global, Module } from '@nestjs/common';
import { AuthContextMiddleware } from './auth-context.middleware';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthContextMiddleware],
  exports: [AuthService, AuthContextMiddleware],
})
export class AuthModule {}
