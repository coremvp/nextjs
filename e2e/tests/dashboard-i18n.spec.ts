import { test } from '@playwright/test';
import * as fixtures from '../utils/local-fixtures';
import { runDashboardLanguageScenario, runDashboardExamplesScenario } from '../scenarios/dashboard-i18n';

test("saves dashboard language without changing the page, draft, session, or access", async ({ browser }, testInfo) => {
  test.setTimeout(240_000);
  await runDashboardLanguageScenario(browser, testInfo, fixtures);
});

test("dashboard example routes render both catalogs without missing-message errors", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  await runDashboardExamplesScenario(browser, testInfo);
});
