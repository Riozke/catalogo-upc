import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Marks a route that skips the global JWT guard (login).
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
