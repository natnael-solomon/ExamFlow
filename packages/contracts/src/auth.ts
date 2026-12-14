
export const ROLES = ['instructor', 'student'] as const;
export type Role = (typeof ROLES)[number];

/** Claims placed in the access token issued by auth-service (Better Auth jwt plugin). */
export interface AccessTokenClaims {
  sub: string;
  email: string;
  name: string;
  role: Role;
  iss: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}
