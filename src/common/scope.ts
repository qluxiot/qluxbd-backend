import type { AuthUser } from '../auth/auth.guards';

/**
 * Row-ownership scope: BD users are always locked to their own id,
 * SUPER_ADMIN may optionally filter by an owner.
 * Returns undefined when no owner filter applies.
 */
export function ownerScope(user: AuthUser, requestedOwnerId?: number): number | undefined {
  if (user.role === 'BD') return user.id;
  return requestedOwnerId;
}

export const numericTransformer = {
  to: (v?: number | null) => v,
  from: (v?: string | null) => (v === null || v === undefined ? v : Number(v)),
};
