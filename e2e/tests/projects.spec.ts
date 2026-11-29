import { expect, test } from "@playwright/test";
import { localUrl, localSupabase, localDatabase } from '../utils/local-fixtures';
import { readFile } from "node:fs/promises";

import { runProjectsScenario } from "../scenarios/projects";

const password = "Projects123!";

const supportedOrganizationsSchema = `
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_name_valid check (
    name = btrim(name) and char_length(name) between 1 and 80
  )
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  constraint organization_memberships_role_valid check (role in ('admin', 'member'))
);

create index organization_memberships_user_organization_idx
  on public.organization_memberships (user_id, organization_id);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null,
  token_hash text not null,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint organization_invitations_email_valid check (
    email = lower(btrim(email)) and char_length(email) between 3 and 320
  ),
  constraint organization_invitations_role_valid check (role in ('admin', 'member')),
  constraint organization_invitations_token_hash_valid check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint organization_invitations_expiry_valid check (expires_at > created_at),
  constraint organization_invitations_token_hash_unique unique (token_hash),
  constraint organization_invitations_organization_email_unique unique (organization_id, email)
);

create index organization_invitations_organization_idx
  on public.organization_invitations (organization_id);

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_invitations enable row level security;

revoke all on table public.organizations from anon, authenticated;
revoke all on table public.organization_memberships from anon, authenticated;
revoke all on table public.organization_invitations from anon, authenticated;
`;

const moveShippedProjectTables = `
create schema projects_migration_saved;
alter table public.projects set schema projects_migration_saved;
alter table public.organization_memberships set schema projects_migration_saved;
alter table public.organization_invitations set schema projects_migration_saved;
alter table public.organizations set schema projects_migration_saved;
`;

class RollbackProof extends Error {}

test("Organization Projects persist and reject foreign authority through browser, API, and Postgres", async ({ browser, request }) => {
  const url = localUrl('NEXT_PUBLIC_SUPABASE_URL');
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!publishableKey) throw new Error('Projects E2E requires a local publishable key.');
  await runProjectsScenario({ browser, request, url, publishableKey, admin: localSupabase(), sql: localDatabase() });
});

test("public Projects preview is sample-only and never calls the Projects API", async ({
  page,
}) => {
  let apiCalls = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/projects")) apiCalls += 1;
  });
  await page.goto("/demo/dashboard/projects");
  await page
    .getByRole("button", { name: "Actions for Customer portal" })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Rename", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("menuitem", { name: "Archive", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "New project" }).click();
  await page
    .getByRole("textbox", { name: "Project name" })
    .fill("Preview draft");
  await expect(
    page.getByRole("link", { name: "Sign in to create" }),
  ).toBeVisible();
  await page.goto("/demo/dashboard/projects");
  await page
    .getByRole("region", { name: "Projects", exact: true })
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/\/demo\/dashboard\/projects\/[^/]+$/);
  await expect(page.getByRole("button", { name: "Save name" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Archive Project" }),
  ).toBeDisabled();
  expect(apiCalls).toBe(0);
});

test("the supported Organizations schema upgrades without losing retained rows", async () => {
  const admin = localSupabase();
  const sql = localDatabase();
  const migration = await readFile(
    new URL(
      "../../supabase/migrations/20260917080347_projects.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `projects-migration-${runId}@example.test`;
  let userId = "";
  let upgradeVerified = false;
  try {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user)
      throw new Error(
        `Unable to create local migration proof user: ${error?.message}`,
      );
    userId = data.user.id;
    const organizationId = crypto.randomUUID();
    const invitationId = crypto.randomUUID();
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(supportedOrganizationsSchema);
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Retained Organization', ${userId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${userId}, 'admin')`;
        await tx`insert into public.organization_invitations
          (id, organization_id, email, role, token_hash, invited_by, expires_at)
          values (
            ${invitationId},
            ${organizationId},
            ${email},
            'member',
            ${"a".repeat(64)},
            ${userId},
            now() + interval '1 day'
          )`;

        await tx.unsafe(migration);

        expect(
          (
            await tx`select name, kind from public.organizations where id = ${organizationId}`
          )[0],
        ).toMatchObject({ name: "Retained Organization", kind: "team" });
        expect(
          (
            await tx`select role from public.organization_memberships
              where organization_id = ${organizationId} and user_id = ${userId}`
          )[0]?.role,
        ).toBe("admin");
        expect(
          (
            await tx`select email, role from public.organization_invitations where id = ${invitationId}`
          )[0],
        ).toMatchObject({ email, role: "member" });
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).not.toBeNull();
        upgradeVerified = true;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(upgradeVerified).toBe(true);
  } finally {
    if (userId) {
      await sql`delete from public.organizations where owner_user_id = ${userId}`;
      await sql`delete from public.users where id = ${userId}`;
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    }
    await sql.end({ timeout: 5 });
  }
});

test("unsafe Organization role constraints fail before Projects creation", async () => {
  const admin = localSupabase();
  const sql = localDatabase();
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const userIds: string[] = [];
  try {
    for (const identity of ["owner", "member"]) {
      const { data, error } = await admin.auth.admin.createUser({
        email: `projects-role-${identity}-${runId}@example.test`,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        throw new Error(
          `Unable to create local role proof user: ${error?.message}`,
        );
      userIds.push(data.user.id);
    }
    const ownerId = userIds[0]!;
    const memberId = userIds[1]!;
    const migration = await readFile(
      new URL(
        "../../supabase/migrations/20260917080347_projects.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const widenedSchema = supportedOrganizationsSchema.replace(
      "constraint organization_memberships_role_valid check (role in ('admin', 'member'))",
      "constraint organization_memberships_role_valid check (role in ('owner', 'admin', 'member'))",
    );
    let rejectionCount = 0;
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(widenedSchema);
        const organizationId = crypto.randomUUID();
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Widened Organization', ${ownerId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${memberId}, 'owner')`;
        await tx.unsafe("savepoint organizations_schema_admission");
        let migrationError: unknown;
        try {
          await tx.unsafe(migration);
        } catch (error) {
          migrationError = error;
        }
        expect(migrationError).toBeDefined();
        await tx.unsafe("rollback to savepoint organizations_schema_admission");
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).toBeNull();
        rejectionCount += 1;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(moveShippedProjectTables);
        await tx.unsafe(widenedSchema);
        const organizationId = crypto.randomUUID();
        await tx`insert into public.organizations (id, name, owner_user_id)
          values (${organizationId}, 'Unvalidated Organization', ${ownerId})`;
        await tx`insert into public.organization_memberships (organization_id, user_id, role)
          values (${organizationId}, ${memberId}, 'owner')`;
        await tx.unsafe(`
          alter table public.organization_memberships
            drop constraint organization_memberships_role_valid;
          alter table public.organization_memberships
            add constraint organization_memberships_role_valid
            check (role in ('admin', 'member')) not valid;
        `);
        await tx.unsafe("savepoint organizations_schema_admission");
        let migrationError: unknown;
        try {
          await tx.unsafe(migration);
        } catch (error) {
          migrationError = error;
        }
        expect(migrationError).toBeDefined();
        await tx.unsafe("rollback to savepoint organizations_schema_admission");
        expect(
          (
            await tx`select role from public.organization_memberships where user_id = ${memberId}`
          )[0]?.role,
        ).toBe("owner");
        expect(
          (await tx`select to_regclass('public.projects') as table_name`)[0]
            ?.table_name,
        ).toBeNull();
        rejectionCount += 1;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(rejectionCount).toBe(2);
  } finally {
    for (const userId of userIds) {
      await sql`delete from public.organizations where owner_user_id = ${userId}`;
      await sql`delete from public.users where id = ${userId}`;
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    }
    await sql.end({ timeout: 5 });
  }
});

test("a custom Projects table makes the migration fail without adoption or row loss", async () => {
  const sql = localDatabase();
  try {
    const migration = await readFile(
      new URL(
        "../../supabase/migrations/20260917080347_projects.sql",
        import.meta.url,
      ),
      "utf8",
    );
    const before =
      await sql`select count(*)::int as count from public.projects`;
    let collisionVerified = false;
    try {
      await sql.begin(async (tx) => {
        await tx.unsafe(
          "alter table public.projects rename to projects_shipped_proof",
        );
        await tx.unsafe("create table public.projects (name text not null)");
        await tx`insert into public.projects (name) values ('Existing tutorial row')`;
        await tx.unsafe("savepoint projects_collision");
        let collision: unknown;
        try {
          await tx.unsafe(
            migration.slice(
              migration.indexOf("CREATE TABLE public.projects ("),
            ),
          );
        } catch (error) {
          collision = error;
        }
        expect((collision as { code?: string })?.code).toBe("42P07");
        await tx.unsafe("rollback to savepoint projects_collision");
        expect((await tx`select name from public.projects`)[0]?.name).toBe(
          "Existing tutorial row",
        );
        collisionVerified = true;
        throw new RollbackProof();
      });
    } catch (error) {
      if (!(error instanceof RollbackProof)) throw error;
    }
    expect(collisionVerified).toBe(true);
    const after = await sql`select count(*)::int as count from public.projects`;
    expect(after[0]?.count).toBe(before[0]?.count);
    expect(
      (
        await sql`select to_regclass('public.projects_shipped_proof') as table_name`
      )[0]?.table_name,
    ).toBeNull();
  } finally {
    await sql.end({ timeout: 5 });
  }
});
