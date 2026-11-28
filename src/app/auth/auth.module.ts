import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard } from '../../core/guards/auth.guard.js';
import { RolesGuard } from '../../core/guards/roles.guard.js';
import { AuthController } from './auth.controller.js';
import { Session } from './entities/session.entity.js';
import { SessionAuthService } from './session-auth/session-auth.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Session])],
  controllers: [AuthController],
  providers: [SessionAuthService, AuthGuard, RolesGuard],
  exports: [SessionAuthService, AuthGuard, RolesGuard],
})
export class AuthModule {}
