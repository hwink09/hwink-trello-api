import { applyDecorators, UseGuards } from '@nestjs/common';
import type { UserRole } from '../../app/user/user-role.enum.js';
import { AuthGuard } from '../guards/auth.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { Roles } from './roles.decorator.js';

export function RolesWithGuard(...roles: [UserRole, ...UserRole[]]) {
  return applyDecorators(Roles(...roles), UseGuards(AuthGuard, RolesGuard));
}
