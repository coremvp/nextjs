import { describe, expect, mock, test } from "bun:test";
mock.module("server-only", () => ({}));

const { getCheckoutSuccessCopy } = await import("../app/checkout/success/page");

describe("checkout success page copy", () => {
  test("demo return page asks the buyer to verify saved billing state rather than claiming payment success", () => {
    const copy = getCheckoutSuccessCopy({}, true);
    expect(copy.isError).toBe(false);
    expect(copy.title).toBe("Check your test purchase");
    expect(copy.description).toContain("verified payment state");
    expect(
      getCheckoutSuccessCopy({ error: "Checkout unavailable." }, true).isError,
    ).toBe(true);
  });
  test("renders the payment success state without an error query", () => {
    expect(getCheckoutSuccessCopy()).toEqual({
      description:
        "Your checkout completed. If you bought as a guest, check your setup email to finish creating your account.",
      isError: false,
      title: "Payment successful",
    });
  });

  test("renders an error state instead of payment success when checkout failed", () => {
    expect(
      getCheckoutSuccessCopy({
        error: "Sign in before starting a subscription.",
      }),
    ).toEqual({
      description:
        "Checkout did not complete. Sign in and try again, or contact support if this keeps happening.",
      isError: true,
      title: "Sign in before starting a subscription.",
    });
  });
});
