import type { Request } from 'express';
import type { AccessTokenClaims } from './auth.service.js';

export type AuthenticatedRequest = Request & { user?: AccessTokenClaims };
