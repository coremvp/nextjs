import { expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { signIn as signInUser } from '../utils/auth';
import { browserJson as projectApi } from '../utils/browser-api';
import type { localDatabase, localSupabase } from '../utils/local-fixtures';

const password = "Projects123!";

async function signIn(page: Page, email: string) {
  await signInUser(page, { email, password });
}

// Wait for the request behind a navigation or change before checking the page.
async function projectRequestAfter(page: Page, path: string | RegExp, action: () => Promise<unknown>, method = "GET", status = 200) {
  const loaded = page.waitForResponse(response => {
    const pathname = new URL(response.url()).pathname;
    return response.request().method() === method &&
      (typeof path === "string" ? pathname === path : path.test(pathname));
  });
  await action();
  expect((await loaded).status()).toBe(status);
}

async function loadProjectPage(page: Page, href?: string, status = 200) {
  const path = href ?? new URL(page.url()).pathname;
  const apiPath = path.replace(/^\/dashboard\/projects/, "/api/projects");
  await projectRequestAfter(page, apiPath, () => href ? page.goto(href) : page.reload(), "GET", status);
}

export async function runProjectsScenario({ browser, request, url, publishableKey, admin, sql }: {
  browser: Browser;
  request: APIRequestContext;
  url: string;
  publishableKey: string;
  admin: ReturnType<typeof localSupabase>;
  sql: ReturnType<typeof localDatabase>;
}) {
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const emailA = `project-owner-${runId}@example.test`;
  const emailB = `project-other-${runId}@example.test`;
  const userIds: string[] = [];
  const projectIds: string[] = [];
  const organizationIds: string[] = [];
  let personalA = "";
  let personalB = "";
  let sharedProjectId = "";
  const contexts: BrowserContext[] = [];
  try {
    for (const email of [emailA, emailB]) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        throw new Error(
          `Unable to create Projects test user: ${error?.message}`,
        );
      userIds.push(data.user.id);
      console.log(`PROJECT_FIXTURE ${runId} ${data.user.id}`);
    }
    const contextA = await browser.newContext();
    contexts.push(contextA);
    const contextB = await browser.newContext();
    contexts.push(contextB);
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const unauthenticated = await request.get(
      "/api/projects?organizationId=00000000-0000-4000-8000-000000000001",
    );
    expect(unauthenticated.status()).toBe(401);
    await signIn(pageA, emailA);
    await signIn(pageB, emailB);
    const [organizationsA, organizationsB] = await Promise.all([
      projectApi(pageA, "/api/organizations"),
      projectApi(pageB, "/api/organizations"),
    ]);
    personalA = organizationsA.body.data.find(
      (item: { kind: string }) => item.kind === "personal",
    )?.id;
    personalB = organizationsB.body.data.find(
      (item: { kind: string }) => item.kind === "personal",
    )?.id;
    expect(personalA).toMatch(/^[0-9a-f-]{36}$/);
    expect(personalB).toMatch(/^[0-9a-f-]{36}$/);
    expect(personalA).not.toBe(personalB);
    const sharedOrganizationName = `Project workspace ${runId}`;
    const sharedOrganization = await projectApi(pageA, "/api/organizations", {
      method: "POST",
      body: { name: sharedOrganizationName },
    });
    expect(sharedOrganization.status).toBe(201);
    organizationIds.push(sharedOrganization.body.data.id);

    await loadProjectPage(pageA, "/dashboard/projects");
    await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
    await pageA.route(
      "**/api/projects?organizationId=*&archived=false",
      (route) => route.abort(),
    );
    await pageA.reload();
    await expect(
      pageA.getByRole("alert").filter({ hasText: "Unable to load Projects" }),
    ).toBeVisible();
    await pageA.unroute("**/api/projects?organizationId=*&archived=false");
    await loadProjectPage(pageA);
    await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
    const displayName = `Customer portal ${runId}`;
    await pageA.getByRole("button", { name: "New project" }).click();
    await pageA.getByLabel("Project name").fill(displayName);
    const createdResponse = pageA.waitForResponse(
      (item) =>
        item.url().endsWith("/api/projects") &&
        item.request().method() === "POST",
    );
    await pageA.getByRole("button", { name: "Create Project" }).click();
    const created = (await (await createdResponse).json()) as {
      data: { id: string; name: string };
    };
    projectIds.push(created.data.id);
    expect(created.data.name).toBe(displayName);
    expect(created.data.id).toMatch(/^[0-9a-f-]{36}$/);
    await expect(pageA).toHaveURL(
      new RegExp(`/dashboard/projects/${created.data.id}$`),
    );
    await loadProjectPage(pageA);
    await expect(
      pageA.getByRole("heading", { name: displayName }),
    ).toBeVisible();
    await pageA.getByRole("button", { name: /^Project:/ }).click();
    await projectRequestAfter(pageA, "/api/projects", () =>
      pageA.getByRole("menuitem", { name: "All Projects" }).click());
    await expect(
      pageA.getByRole("link", { name: new RegExp(displayName) }),
    ).toBeVisible();

    const duplicate = await projectApi(pageA, "/api/projects", {
      method: "POST",
      body: { organizationId: personalA, name: displayName },
    });
    expect(duplicate.status).toBe(201);
    projectIds.push(duplicate.body.data.id);
    expect(duplicate.body.data.id).not.toBe(created.data.id);
    const expectDuplicateUnchanged = async () => {
      const sibling = await projectApi(
        pageA,
        `/api/projects/${duplicate.body.data.id}`,
      );
      expect(sibling.status).toBe(200);
      expect(sibling.body.data).toMatchObject({
        id: duplicate.body.data.id,
        organizationId: personalA,
        name: displayName,
        archivedAt: null,
      });
    };
    for (let index = 0; index < 21; index += 1) {
      const result = await projectApi(pageA, "/api/projects", {
        method: "POST",
        body: { organizationId: personalA, name: `Additional ${index}` },
      });
      expect(result.status).toBe(201);
      projectIds.push(result.body.data.id);
    }
    const firstPage = await projectApi(
      pageA,
      `/api/projects?organizationId=${personalA}&archived=false`,
    );
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.data).toHaveLength(20);
    expect(firstPage.body.nextCursor).toBeTruthy();
    const secondPage = await projectApi(
      pageA,
      `/api/projects?organizationId=${personalA}&archived=false&cursor=${encodeURIComponent(firstPage.body.nextCursor)}`,
    );
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data).toHaveLength(3);
    expect(secondPage.body.nextCursor).toBeNull();
    expect(
      new Set(
        [...firstPage.body.data, ...secondPage.body.data].map(
          (project: { id: string }) => project.id,
        ),
      ).size,
    ).toBe(23);
    await loadProjectPage(pageA);
    await pageA.getByRole("button", { name: "Project: All Projects" }).click();
    await pageA.getByRole("menuitem", { name: "Load more Projects" }).click();
    await projectRequestAfter(pageA, /^\/api\/projects\/[0-9a-f-]{36}$/, () =>
      pageA.getByRole("menuitem", { name: "Additional 0" }).click());
    await expect(
      pageA.getByRole("heading", { name: "Additional 0" }),
    ).toBeVisible();
    await expect(pageA).toHaveURL(/\/dashboard\/projects\/[0-9a-f-]{36}$/);
    await loadProjectPage(pageA);
    await expect(
      pageA.getByRole("button", { name: "Project: Additional 0" }),
    ).toBeVisible();
    await pageA.getByRole("button", { name: "Project: Additional 0" }).click();
    await projectRequestAfter(pageA, "/api/projects", () =>
      pageA.getByRole("menuitem", { name: "All Projects" }).click());
    await expect(pageA).toHaveURL(/\/dashboard\/projects$/);
    const invalid = await projectApi(pageA, "/api/projects", {
      method: "POST",
      body: { organizationId: personalA, name: "   ", ownerId: userIds[1] },
    });
    expect(invalid.status).toBe(400);

    await loadProjectPage(pageA, `/dashboard/projects/${created.data.id}`);
    const renamed = `Renamed portal ${runId}`;
    await pageA.getByLabel("Project name").fill(renamed);
    await projectRequestAfter(pageA, `/api/projects/${created.data.id}`, () =>
      pageA.getByRole("button", { name: "Save name" }).click(), "PATCH");
    await expect(pageA.getByRole("heading", { name: renamed })).toBeVisible();
    await expectDuplicateUnchanged();
    await loadProjectPage(pageA);
    await expect(pageA.getByRole("heading", { name: renamed })).toBeVisible();
    await projectRequestAfter(pageA, `/api/projects/${created.data.id}`, () =>
      pageA.getByRole("button", { name: "Archive Project" }).click(), "PATCH");
    await expect(
      pageA.getByRole("button", { name: "Restore Project" }),
    ).toBeVisible();
    const archived =
      await sql`select archived_at from public.projects where id = ${created.data.id}`;
    expect(archived[0]?.archived_at).not.toBeNull();
    await expect(
      pageA.getByRole("button", { name: `Project: ${renamed}` }),
    ).toBeVisible();
    await expectDuplicateUnchanged();
    expect(
      (
        await projectApi(pageA, `/api/projects/${created.data.id}`, {
          method: "PATCH",
          body: { action: "archive" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await sql`select archived_at from public.projects where id = ${created.data.id}`
      )[0]?.archived_at?.getTime(),
    ).toBe(archived[0]?.archived_at?.getTime());
    expect(
      (
        await projectApi(pageA, `/api/projects/${created.data.id}`, {
          method: "PATCH",
          body: { action: "rename", name: "Denied" },
        })
      ).status,
    ).toBe(409);
    await loadProjectPage(pageA);
    await expect(
      pageA.getByRole("button", { name: `Project: ${renamed}` }),
    ).toBeVisible();
    const archivedSibling = await projectApi(
      pageA,
      `/api/projects/${duplicate.body.data.id}`,
      { method: "PATCH", body: { action: "archive" } },
    );
    expect(archivedSibling.status).toBe(200);
    expect(archivedSibling.body.data.archivedAt).toBeTruthy();
    await projectRequestAfter(pageA, `/api/projects/${created.data.id}`, () =>
      pageA.getByRole("button", { name: "Restore Project" }).click(), "PATCH");
    await expect(
      pageA.getByRole("button", { name: "Archive Project" }),
    ).toBeVisible();
    expect(
      (
        await sql`select archived_at from public.projects where id = ${created.data.id}`
      )[0]?.archived_at,
    ).toBeNull();
    const siblingAfterRestore = await projectApi(
      pageA,
      `/api/projects/${duplicate.body.data.id}`,
    );
    expect(siblingAfterRestore.status).toBe(200);
    expect(siblingAfterRestore.body.data).toMatchObject({
      id: duplicate.body.data.id,
      organizationId: personalA,
      name: displayName,
      archivedAt: archivedSibling.body.data.archivedAt,
    });
    expect(
      (
        await projectApi(pageA, `/api/projects/${created.data.id}`, {
          method: "PATCH",
          body: { action: "restore" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await sql`select archived_at from public.projects where id = ${created.data.id}`
      )[0]?.archived_at,
    ).toBeNull();

    await loadProjectPage(pageB, "/dashboard/projects");
    await expect(pageB.getByText("No active Projects yet.")).toBeVisible();
    expect(
      (await projectApi(pageB, `/api/projects/${created.data.id}`)).status,
    ).toBe(404);
    for (const action of [
      { action: "rename", name: "Foreign" },
      { action: "archive" },
      { action: "restore" },
    ]) {
      expect(
        (
          await projectApi(pageB, `/api/projects/${created.data.id}`, {
            method: "PATCH",
            body: action,
          })
        ).status,
      ).toBe(404);
    }
    await loadProjectPage(pageB, `/dashboard/projects/${created.data.id}`, 404);
    await expect(
      pageB.getByText("Project not found or inaccessible."),
    ).toBeVisible();
    const stored =
      await sql`select organization_id, name, archived_at from public.projects where id = ${created.data.id}`;
    expect(stored[0]?.organization_id).toBe(personalA);
    expect(stored[0]?.name).toBe(renamed);
    expect(stored[0]?.archived_at).toBeNull();

    const { data: session, error: loginError } =
      await admin.auth.signInWithPassword({ email: emailA, password });
    if (loginError || !session.session)
      throw new Error(
        "Unable to obtain authenticated Data API proof token.",
      );
    const direct = await request.get(`${url}/rest/v1/projects?select=id`, {
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${session.session.access_token}`,
      },
    });
    expect([401, 403]).toContain(direct.status());

    const sharedProjectName = `Shared workspace ${runId}`;
    const sharedProject = await projectApi(pageA, "/api/projects", {
      method: "POST",
      body: {
        organizationId: organizationIds[0],
        name: sharedProjectName,
      },
    });
    expect(sharedProject.status).toBe(201);
    sharedProjectId = sharedProject.body.data.id;

    await loadProjectPage(pageA, "/dashboard/projects");
    await expect(pageA.getByText("Additional 20")).toBeVisible();
    await projectRequestAfter(pageA, "/api/projects", () =>
      pageA.getByRole("button", { name: "Next page" }).click());
    await expect(pageA.getByText(renamed)).toBeVisible();
    await pageA.getByRole("button", { name: /Personal/ }).click();
    await pageA
      .getByRole("menuitem", { name: new RegExp(sharedOrganizationName) })
      .click();
    await expect(pageA.getByText(sharedProjectName)).toBeVisible();
    await expect(pageA.getByRole("button", { name: "First page" })).toHaveCount(
      0,
    );
    await pageA
      .getByRole("button", { name: new RegExp(sharedOrganizationName) })
      .click();
    await pageA.getByRole("menuitem", { name: /Personal/ }).click();
    await expect(pageA.getByText("Additional 20")).toBeVisible();
    await expect(pageA.getByRole("button", { name: "First page" })).toHaveCount(
      0,
    );
    await pageA
      .getByRole("button", { name: `Open account menu for ${emailA}` })
      .click();
    await pageA.getByRole("menuitem", { name: "Sign out" }).click();
    await pageA.waitForURL(/\/signin/);
    await signIn(pageA, emailB);
    await loadProjectPage(pageA, "/dashboard/projects");
    await expect(pageA.getByText("No active Projects yet.")).toBeVisible();
    await expect(pageA.getByText("Additional 20")).toHaveCount(0);

    const missing = await request.get(`/api/projects/${created.data.id}`);
    expect(missing.status()).toBe(401);
    expect(
      (
        await sql`select id from public.projects where organization_id = ${personalA}`
      ).length,
    ).toBe(projectIds.length);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    try {
      for (const id of [...projectIds, sharedProjectId]) {
        if (!id) continue;
        await sql`delete from public.projects where id = ${id}`;
      }
      for (const id of [...organizationIds, personalA, personalB]) {
        if (id) await sql`delete from public.organizations where id = ${id}`;
      }
      for (const id of userIds) {
        await sql`delete from public.users where id = ${id}`;
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) throw error;
      }
      for (const id of [...projectIds, sharedProjectId]) {
        if (!id) continue;
        expect(
          (await sql`select id from public.projects where id = ${id}`).length,
        ).toBe(0);
      }
      for (const id of userIds)
        expect(
          (await sql`select id from auth.users where id = ${id}`).length,
        ).toBe(0);
    } finally {
      await sql.end({ timeout: 5 });
    }
  }
}
