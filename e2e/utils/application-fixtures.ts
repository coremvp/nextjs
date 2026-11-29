import type * as local from './local-fixtures';

export type ApplicationFixtures = Pick<typeof local,
  'createConfirmedLocalUser' | 'localDatabase' | 'localSupabase'>;

// Clean up only the test accounts this scenario created.
export async function guardFixtureCleanup(
  sql: ReturnType<typeof local.localDatabase>, ids: string[], emails: string[],
) {
  if (!ids.length) return;
  const users = await sql`select id,email from auth.users where id in ${sql(ids)}`;
  if (users.length !== ids.length || users.some(user => !emails.includes(user.email)))
    throw new Error('Fixture identity mismatch; cleanup stopped.');
  const foreign = await sql`select m.user_id from public.organization_memberships m
    join public.organizations o on o.id=m.organization_id
    where o.owner_user_id in ${sql(ids)} and m.user_id not in ${sql(ids)}`;
  const billing = await sql`select user_id from public.customers where user_id in ${sql(ids)}
    union all select user_id from public.subscriptions where user_id in ${sql(ids)}`;
  if (foreign.length || billing.length)
    throw new Error('Outside fixture ownership; cleanup stopped.');
}
