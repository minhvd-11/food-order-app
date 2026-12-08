// The fields of the Supabase session user this needs
export interface SessionIdentity {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
}

export interface ProfileLookups<P> {
  byId: (id: string) => Promise<P | null>;
  byEmail: (email: string) => Promise<P | null>;
}

/**
 * The Prisma profile of the signed-in user. Normally it shares the Supabase
 * user ID; one legacy row predates that, so fall back to the session's email,
 * but only once Supabase has confirmed it. Never match by name or shortName.
 */
export async function resolveRecapProfile<P>(
  user: SessionIdentity,
  lookups: ProfileLookups<P>,
): Promise<P | null> {
  const byId = await lookups.byId(user.id);
  if (byId) return byId;

  if (user.email && user.email_confirmed_at) {
    return lookups.byEmail(user.email);
  }
  return null;
}
