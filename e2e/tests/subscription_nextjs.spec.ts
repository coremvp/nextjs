import { test } from "@playwright/test";
import { demoBillingProvider } from "../utils/demo-billing";

import {
  runAuthenticatedPolarSubscriptionScenario,
  runAuthenticatedSubscriptionScenario,
} from "../scenarios/authenticated-subscription";
import { establishLocalBillingSession } from "../utils/local-session";

test.describe("Next.js Template - Subscription Purchase (Recurring)", () => {
  test.setTimeout(180000);

  if ((demoBillingProvider || process.env.PAYMENT_PROVIDER) === "polar") {
    for (const billingPeriod of ["monthly", "yearly"] as const)
      test(`complete Polar ${billingPeriod} subscription checkout flow`, async ({
        page,
      }, testInfo) => {
        await runAuthenticatedPolarSubscriptionScenario({
          page,
          testInfo,
          billingPeriod,
          establishSession: (scenarioPage) =>
            establishLocalBillingSession(scenarioPage, "subscription"),
        });
      });
  } else {
    for (const billingPeriod of ["monthly", "yearly"] as const)
      test(`complete signup and ${billingPeriod} subscription checkout flow`, async ({
        page,
      }) => {
        await runAuthenticatedSubscriptionScenario({
          establishSession: (scenarioPage) =>
            establishLocalBillingSession(scenarioPage, "subscription"),
          page,
          billingPeriod,
        });
      });
  }
});
