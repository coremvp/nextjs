import { test } from '@playwright/test';
import * as fixtures from '../utils/local-fixtures';
import { runOrganizationsScenario } from '../scenarios/organizations';

test("proves organization UI, invitations, roles, removal, and cross-tenant isolation", async ({ browser }) => {
  await runOrganizationsScenario(browser, fixtures);
});
