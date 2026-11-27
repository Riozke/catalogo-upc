import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../users/user.entity.js';

export const ROLES_KEY = 'roles';

// Restricts a route or controller to the listed roles (403 for the others).
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
