import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../app/user/user-role.enum.js';

export const ROLES_KEY = Symbol('roles');

export function Roles(...roles: UserRole[]) {
  return SetMetadata(ROLES_KEY, roles);
}
