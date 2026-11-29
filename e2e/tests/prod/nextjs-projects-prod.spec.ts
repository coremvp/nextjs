import { test } from '@playwright/test';
import { runProjectsScenario } from '../../scenarios/projects';
import { hostedProjectsFixtures } from '../../utils/hosted-projects-fixtures';

// Same timeout as the hosted subscription test.
test.setTimeout(360000);

test('Organization Projects persist and reject foreign authority through browser, API, and Postgres', async ({ browser, request }) => {
  await runProjectsScenario({ browser, request, ...hostedProjectsFixtures() });
});
