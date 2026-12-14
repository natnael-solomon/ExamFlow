import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES, type AuthenticatedUser, type Role } from '@exam/contracts';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

export const IS_PUBLIC_KEY = 'exam:isPublic';
export const ROLES_KEY = 'exam:roles';

/** Marks a route or controller as reachable without an access token. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** Restricts a route or controller to the listed roles. */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);

/** Injects the authenticated user resolved by {@link JwtAuthGuard}. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    return request.user;
  },
);

/** Converts verified JWT claims into the internal user shape, or null when a claim is missing/invalid. */
export function toAuthenticatedUser(payload: JWTPayload): AuthenticatedUser | null {
  const { sub, email, name, role } = payload as Record<string, unknown>;
  if (typeof sub !== 'string' || typeof email !== 'string' || typeof name !== 'string') {
    return null;
  }
  if (typeof role !== 'string' || !(ROLES as readonly string[]).includes(role)) {
    return null;
  }
  return { id: sub, email, name, role: role as Role };
}

/**
 * Verifies the `Authorization: Bearer <jwt>` access token against the auth-service JWKS.
 * The JWKS is fetched lazily and cached by jose, so no per-request call to auth-service is needed.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly issuer: string;

  constructor(private readonly reflector: Reflector) {
    const jwksUrl = process.env.AUTH_JWKS_URL ?? 'http://localhost:8080/api/auth/jwks';
    this.issuer = process.env.AUTH_ISSUER ?? 'http://localhost:8080';
    this.jwks = createRemoteJWKSet(new URL(jwksUrl));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      user?: AuthenticatedUser;
    }>();
    const headerValue = request.headers.authorization;
    const header = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    const [scheme, token] = header?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    let user: AuthenticatedUser | null;
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: this.issuer,
      });
      user = toAuthenticatedUser(payload);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (!user) {
      throw new UnauthorizedException('Access token is missing required claims');
    }
    request.user = user;

    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles?.length && !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Your role is not allowed to perform this action');
    }
    return true;
  }
}
