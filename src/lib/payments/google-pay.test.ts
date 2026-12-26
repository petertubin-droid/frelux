import { describe, expect, it, vi } from "vitest";
import {
  GOOGLE_PAY_SCRIPT_URL,
  googlePayAvailability,
  googlePayCurrencies,
  googlePayEnvironment,
  googlePayRequest,
  isGooglePayGateway,
  isGooglePayReadyOnDevice,
  walletCheckoutParam,
} from "./google-pay";

/** A window whose Google Pay API answers whatever the test needs. */
function fakeWindow(
  answer: { result?: boolean } | null | (() => Promise<never>),
  hostname = "freluxtools.com",
) {
  const constructed: Array<{ environment: string }> = [];
  const win = {
    isSecureContext: true,
    location: { hostname },
    google: {
      payments: {
        api: {
          PaymentsClient: class {
            constructor(options: { environment: string }) {
              constructed.push(options);
            }
            isReadyToPay = vi.fn(() =>
              typeof answer === "function"
                ? answer()
                : Promise.resolve(answer),
            );
          },
        },
      },
    },
  };
  return { win, constructed };
}

describe("Google Pay availability", () => {
  it("offers Google Pay on the two card gateways", () => {
    expect(
      googlePayAvailability({ gateway: "paystack", currency: "NGN", secure: true }),
    ).toEqual({ available: true });
    expect(
      googlePayAvailability({
        gateway: "flutterwave",
        currency: "EUR",
        secure: true,
      }),
    ).toEqual({ available: true });
  });

  it("never offers it on a crypto rail", () => {
    expect(
      googlePayAvailability({
        gateway: "nowpayments",
        currency: "USD",
        secure: true,
      }),
    ).toEqual({ available: false, reason: "gateway" });
    expect(
      googlePayAvailability({ gateway: "btcpay", currency: "USD", secure: true }),
    ).toEqual({ available: false, reason: "gateway" });
  });

  it("refuses a plain-http page", () => {
    expect(
      googlePayAvailability({ gateway: "paystack", currency: "NGN", secure: false }),
    ).toEqual({ available: false, reason: "insecure" });
  });

  it("refuses a currency nothing can charge", () => {
    expect(
      googlePayAvailability({ gateway: "paystack", currency: "XYZ", secure: true }),
    ).toEqual({ available: false, reason: "currency" });
    expect(
      googlePayAvailability({ gateway: "paystack", currency: "", secure: true }),
    ).toEqual({ available: false, reason: "currency" });
  });

  it("reads the currency case-insensitively", () => {
    expect(
      googlePayAvailability({ gateway: "paystack", currency: " ngn ", secure: true })
        .available,
    ).toBe(true);
  });

  it("lists the currencies a card charge can settle", () => {
    const codes = googlePayCurrencies();
    expect(codes).toContain("NGN");
    expect(codes).toContain("USD");
    expect(codes).toContain("EUR");
    expect(codes).not.toContain("XYZ");
  });

  it("recognises its gateways", () => {
    expect(isGooglePayGateway("paystack")).toBe(true);
    expect(isGooglePayGateway("flutterwave")).toBe(true);
    expect(isGooglePayGateway("nowpayments")).toBe(false);
    expect(isGooglePayGateway(undefined)).toBe(false);
  });

  it("sends the wallet only when it is Google Pay", () => {
    expect(walletCheckoutParam("google_pay")).toBe("google_pay");
    expect(walletCheckoutParam(null)).toBeNull();
    expect(walletCheckoutParam(undefined)).toBeNull();
  });
});

describe("Google Pay environment", () => {
  it("uses TEST on a local host and PRODUCTION on the site", () => {
    expect(googlePayEnvironment("localhost")).toBe("TEST");
    expect(googlePayEnvironment("127.0.0.1")).toBe("TEST");
    expect(googlePayEnvironment("studio.local")).toBe("TEST");
    expect(googlePayEnvironment("freluxtools.com")).toBe("PRODUCTION");
    expect(googlePayEnvironment(undefined)).toBe("PRODUCTION");
  });

  it("asks for the card method at API v2", () => {
    const request = googlePayRequest();
    expect(request.apiVersion).toBe(2);
    expect(request.apiVersionMinor).toBe(0);
    expect(request.allowedPaymentMethods).toHaveLength(1);
    expect(request.allowedPaymentMethods[0].type).toBe("CARD");
    expect(GOOGLE_PAY_SCRIPT_URL).toContain("pay.google.com");
  });
});

describe("Google Pay device readiness", () => {
  it("is false with no browser at all", async () => {
    expect(await isGooglePayReadyOnDevice({ win: null, doc: null })).toBe(false);
  });

  it("is false on a page that is not secure", async () => {
    const { win } = fakeWindow({ result: true });
    win.isSecureContext = false;
    const ready = await isGooglePayReadyOnDevice({
      win,
      doc: document,
      load: async () => undefined,
    });
    expect(ready).toBe(false);
  });

  it("is true when the device reports Google Pay", async () => {
    const { win, constructed } = fakeWindow({ result: true }, "localhost");
    const load = vi.fn(async () => undefined);
    const ready = await isGooglePayReadyOnDevice({ win, doc: document, load });
    expect(ready).toBe(true);
    // The API was already on the page, so no script was fetched.
    expect(load).not.toHaveBeenCalled();
    expect(constructed).toEqual([{ environment: "TEST" }]);
  });

  it("is false when the device cannot pay", async () => {
    const { win } = fakeWindow({ result: false });
    expect(
      await isGooglePayReadyOnDevice({ win, doc: document, load: async () => undefined }),
    ).toBe(false);
    const { win: empty } = fakeWindow(null);
    expect(
      await isGooglePayReadyOnDevice({
        win: empty,
        doc: document,
        load: async () => undefined,
      }),
    ).toBe(false);
  });

  it("is false, not broken, when the script cannot load", async () => {
    const win = { isSecureContext: true, location: { hostname: "freluxtools.com" } };
    const ready = await isGooglePayReadyOnDevice({
      win,
      doc: document,
      load: async () => {
        throw new Error("blocked by the browser");
      },
    });
    expect(ready).toBe(false);
  });

  it("is false when the loaded script has no API", async () => {
    const win = { isSecureContext: true, location: { hostname: "freluxtools.com" } };
    expect(
      await isGooglePayReadyOnDevice({ win, doc: document, load: async () => undefined }),
    ).toBe(false);
  });

  it("injects the Google Pay script and reads the API it brings", async () => {
    const appended: HTMLScriptElement[] = [];
    const doc = {
      createElement: () => ({ src: "", async: false, addEventListener: () => {} }),
      head: {
        appendChild: (el: unknown) => {
          appended.push(el as HTMLScriptElement);
        },
      },
    } as unknown as Document;
    const win: Record<string, unknown> = {
      isSecureContext: true,
      location: { hostname: "freluxtools.com" },
    };
    const load = async () => {
      // The real script defines window.google.payments.api.
      win.google = {
        payments: {
          api: {
            PaymentsClient: class {
              isReadyToPay = async () => ({ result: true });
            },
          },
        },
      };
    };
    expect(await isGooglePayReadyOnDevice({ win, doc, load })).toBe(true);
    expect(appended).toHaveLength(0); // the stub supplied the API

    // With the default loader the tag is injected with Google's URL, and the
    // load event settles it even though the script defines no API here.
    const doc2 = {
      createElement: () => {
        const listeners: Record<string, () => void> = {};
        return {
          src: "",
          async: false,
          addEventListener: (type: string, fn: () => void) => {
            listeners[type] = fn;
          },
          fire: (type: string) => listeners[type]?.(),
        };
      },
      head: {
        appendChild: (el: { fire: (type: string) => void }) => {
          appended.push(el as unknown as HTMLScriptElement);
          queueMicrotask(() => el.fire("load"));
        },
      },
    } as unknown as Document;
    expect(
      await isGooglePayReadyOnDevice({ win: { isSecureContext: true }, doc: doc2 }),
    ).toBe(false);
    expect(appended[0]?.src).toBe(GOOGLE_PAY_SCRIPT_URL);
  });

  it("is false when isReadyToPay rejects", async () => {
    const { win } = fakeWindow(() => Promise.reject(new Error("nope")));
    expect(
      await isGooglePayReadyOnDevice({ win, doc: document, load: async () => undefined }),
    ).toBe(false);
  });
});
