import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AuthService, AuthenticatedProfile } from './auth.service';
import { extractProfileAuthToken } from './profile-token.utils';

export interface AuthenticatedRequest extends Request {
  authProfile?: AuthenticatedProfile;
}

/**
 * Resolves `Authorization: Bearer <token>`, `x-api-key`, or `x-admin-token` against `profile_api_tokens`.
 * Keeps existing tokenless local requests backward-compatible (falling back to `x-profile-id`).
 */
@Injectable()
export class AuthContextMiddleware implements NestMiddleware {
  constructor(private readonly authService: AuthService) {}

  async use(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const extracted = extractProfileAuthToken(req.headers);
    if (!extracted) {
      next();
      return;
    }

    const authenticated = await this.authService.resolveToken(extracted.token);
    if (!authenticated) {
      res.status(401).json({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Неверный, отозванный или просроченный токен доступа.',
      });
      return;
    }

    req.authProfile = authenticated;
    // Pin caller identity to the token's own profile (even for admin tokens) so x-profile-id cannot spoof another user.
    req.headers['x-profile-id'] = authenticated.id;

    next();
  }
}
