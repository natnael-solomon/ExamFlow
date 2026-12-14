import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { admin, jwt } from 'better-auth/plugins';
import { adminAc, userAc } from 'better-auth/plugins/admin/access';
import type { PrismaClient } from '../generated/prisma';

/** Injection token for the Better Auth instance. */
export const AUTH_INSTANCE = Symbol('AUTH_INSTANCE');

export interface AuthConfig {
  baseUrl: string;
  issuer: string;
  trustedOrigins: string[];
  secret: string;
}

/**
 * Better Auth lives in auth-service only.
 * - email/password sign-up always creates a STUDENT (`defaultRole: "student"`).
 * - The admin plugin contributes the `role` field and role checks; "instructor" is the admin role.
 *   There is no public endpoint that lets a user choose a role.
 * - The jwt plugin signs 60-minute access tokens (EdDSA by default) and exposes the JWKS at
 *   `/api/auth/jwks`. `definePayload` puts email, name and role into the token.
 */
export function createAuth(prisma: PrismaClient, config: AuthConfig) {
  return betterAuth({
    baseURL: config.baseUrl,
    basePath: '/api/auth',
    secret: config.secret,
    trustedOrigins: config.trustedOrigins,
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      autoSignIn: true,
    },
    plugins: [
      admin({
        defaultRole: 'student',
        // Intentionally no `adminRoles`: nobody is a Better Auth "admin", so the admin-plugin
        // user-management endpoints are unusable. The plugin only supplies the `role` field
        // (values: student | instructor) and the access-control definitions.
        roles: {
          instructor: adminAc,
          student: userAc,
        },
      }),
      jwt({
        jwt: {
          issuer: config.issuer,
          audience: config.issuer,
          expirationTime: '60m',
          definePayload: ({ user }) => ({
            email: user.email,
            name: user.name,
            role: (user as { role?: string }).role ?? 'student',
          }),
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
