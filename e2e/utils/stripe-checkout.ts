import { expect, type Frame, type Locator, type Page } from "@playwright/test";

type CheckoutMode = "payment" | "subscription";

async function checkoutForm(page: Page): Promise<{ frame: Frame; embedded: boolean }> {
  let found: { frame: Frame; embedded: boolean } | undefined;
  await expect.poll(async () => {
    for (const frame of page.frames()) {
      if (await frame.locator('input[name="cardNumber"]').isVisible().catch(() => false)) {
        found = { frame, embedded: false };
        return true;
      }
      if (frame.url().startsWith('https://js.stripe.com/') &&
          await frame.locator('input[name="number"]').isVisible().catch(() => false)) {
        found = { frame, embedded: true };
        return true;
      }
    }
    return false;
  }, { timeout: 30000 }).toBe(true);
  if (!found) throw new Error('Stripe Checkout payment form was not found.');
  return found;
}

export async function fillStripeTestPayment(
  page: Page,
  billingName = "CoreMVP E2E",
  guestEmail?: string,
) {
  const { frame, embedded } = await checkoutForm(page);
  const input = (legacy: string, current: string) =>
    frame.locator(`input[name="${embedded ? current : legacy}"]`);
  const select = (legacy: string, current: string) =>
    frame.locator(`select[name="${embedded ? current : legacy}"]`);
  const email = frame.locator('input[name="email"], input#email').first();
  if (guestEmail) await email.fill(guestEmail);
  // Typing lets Stripe register the number; a pasted value is sometimes left
  // incomplete, and the submit click then only focuses this field.
  await input('cardNumber', 'number').pressSequentially('4242424242424242', { delay: 20 });
  await input('cardExpiry', 'expiry').fill('1240');
  await input('cardCvc', 'cvc').fill('123');
  await input('billingName', 'name').fill(billingName);

  const countrySelect = select('billingCountry', 'country');
  if (await countrySelect.isVisible()) await countrySelect.selectOption('US');
  const addressInput = input('billingAddressLine1', 'addressLine1');
  if (await addressInput.isVisible()) await addressInput.fill('123 CoreMVP Test Ave');
  const cityInput = input('billingLocality', 'locality');
  if (await cityInput.isVisible()) await cityInput.fill('San Francisco');
  const zipInput = input('billingPostalCode', 'postalCode');
  if (await zipInput.isVisible()) await zipInput.fill('94102');
  const stateSelect = select('billingAdministrativeArea', 'administrativeArea');
  if (await stateSelect.isVisible()) await stateSelect.selectOption('CA');
  if (guestEmail) await enterGuestEmail(page, email, guestEmail);
}

// Entering an email starts a Link account lookup. A Pay click made while that
// lookup runs can be dropped, so wait for the lookup to answer first.
async function enterGuestEmail(page: Page, email: Locator, guestEmail: string) {
  const lookup = page
    .waitForResponse(/\/v1\/consumers\/sessions\/lookup/, { timeout: 10000 })
    .catch(() => null);
  await email.fill(guestEmail);
  await email.blur();
  await lookup;
}

// Stripe can ignore a submit click that lands right after the last field is
// filled: the button looks enabled but no confirm request is sent. Click, wait
// for Stripe's confirm request, and click once more only if none was sent.
const CONFIRM_REQUEST = /\/payment_pages\/[^/?]+\/confirm/;

async function clickUntilConfirmSent(page: Page, button: Locator) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const confirmSent = page
      .waitForRequest(
        (request) =>
          request.method() === 'POST' && CONFIRM_REQUEST.test(request.url()),
        { timeout: 5000 },
      )
      .then(
        () => true,
        () => false,
      );
    await button.click();
    if (await confirmSent) return;
  }
  throw new Error('Stripe Checkout sent no payment confirmation after two clicks.');
}

export async function submitStripeCheckout(page: Page, mode: CheckoutMode) {
  const { frame } = await checkoutForm(page);
  if (mode === "subscription") {
    const subscribeButton = frame.locator(
      'button[type="submit"]:has-text("Subscribe")',
    );
    if (
      await subscribeButton.isVisible({ timeout: 10000 }).catch(() => false)
    ) {
      await expect(subscribeButton).toBeEnabled({ timeout: 10000 });
      await clickUntilConfirmSent(page, subscribeButton);
      return;
    }
  }

  const payButton = frame.locator('button[type="submit"]:has-text("Pay")');
  await expect(payButton).toBeEnabled({ timeout: 10000 });
  await clickUntilConfirmSent(page, payButton);
}
