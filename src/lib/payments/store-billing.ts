/**
 * In-app purchases for the FRELUX store app: Google Play Billing on Android,
 * Apple In-App Purchase on iOS. The website never loads this; it keeps
 * Paystack and Flutterwave.
 *
 * The native side is cordova-plugin-purchase (works under Capacitor). A
 * purchase is only "done" once our server has checked it with Google or
 * Apple (`store-purchase-verify`) and granted the plan; only then is the
 * store transaction finished (acknowledged). A purchase the server could not
 * check stays unfinished, so the store retries it next launch and Google
 * refunds it automatically after three days if it is never acknowledged.
 */
import { supabase, getFunctionErrorMessage } from "@/lib/supabase";
import { getNativePlatform, storeName, type NativePlatform } from "@/lib/native/platform";
import {
  STORE_PRODUCT_IDS,
  isStorePlan,
  storeProductId,
  type BillingCycle,
} from "@/lib/payments/store-catalog";

export interface StoreProductInfo {
  id: string;
  /** Localised price string from the store, e.g. "₦4,500.00". */
  price: string | null;
}

/** What the server needs to check one store transaction. */
export interface StorePurchaseProof {
  platform: NativePlatform;
  productId: string;
  /** Google Play purchase token. */
  purchaseToken?: string;
  /** App Store transaction ID. */
  transactionId?: string;
}

export interface StoreVerifyResult {
  ok: boolean;
  plan?: string;
  paidUntil?: string | null;
  error?: string;
}

export type StorePurchaseOutcome =
  | { ok: true; plan: string; paidUntil: string | null }
  | { ok: false; cancelled?: boolean; error: string };

/** The native store, behind a small interface so it can be faked in tests. */
export interface StoreAdapter {
  platform: NativePlatform;
  init(
    productIds: readonly string[],
    accountId: string,
    onApproved: (proof: StorePurchaseProof, finish: () => Promise<void>) => void,
  ): Promise<void>;
  products(): StoreProductInfo[];
  /** Resolves when the store sheet closes; the result arrives via onApproved. */
  order(productId: string): Promise<{ cancelled: boolean; error?: string }>;
  restore(): Promise<void>;
}

// ── Minimal typing of the cordova-plugin-purchase global ──────────────────
interface CdvTransaction {
  transactionId: string;
  purchaseId?: string;
  products: { id: string }[];
  finish(): Promise<void>;
}
interface CdvOffer {
  order(): Promise<{ code?: number; message?: string } | undefined>;
}
interface CdvProduct {
  id: string;
  pricing?: { price?: string };
  getOffer(): CdvOffer | undefined;
}
interface CdvStore {
  applicationUsername?: string | (() => string | undefined);
  obfuscator?: string;
  register(p: { id: string; type: string; platform: string }[]): void;
  when(): { approved(cb: (t: CdvTransaction) => void): unknown };
  initialize(platforms: string[]): Promise<unknown>;
  get(id: string, platform?: string): CdvProduct | undefined;
  restorePurchases(): Promise<unknown>;
}
interface CdvGlobal {
  store: CdvStore;
  ProductType: { PAID_SUBSCRIPTION: string };
  Platform: { GOOGLE_PLAY: string; APPLE_APPSTORE: string };
  ErrorCode: { PAYMENT_CANCELLED: number };
}

export function createCdvPurchaseAdapter(
  platform: NativePlatform,
  cdv: CdvGlobal | undefined = (globalThis as { CdvPurchase?: CdvGlobal }).CdvPurchase,
): StoreAdapter | null {
  if (!cdv?.store) return null;
  const { store } = cdv;
  const storePlatform =
    platform === "android" ? cdv.Platform.GOOGLE_PLAY : cdv.Platform.APPLE_APPSTORE;
  let ids: readonly string[] = [];
  return {
    platform,
    async init(productIds, accountId, onApproved) {
      ids = productIds;
      // The raw account UUID becomes Google's obfuscatedAccountId and Apple's
      // appAccountToken, so the server can tie each purchase to this account.
      store.obfuscator = "disabled";
      store.applicationUsername = accountId;
      store.register(
        productIds.map((id) => ({
          id,
          type: cdv.ProductType.PAID_SUBSCRIPTION,
          platform: storePlatform,
        })),
      );
      store.when().approved((t) => {
        const productId = t.products[0]?.id;
        if (!productId) return;
        onApproved(
          {
            platform,
            productId,
            ...(platform === "android"
              ? { purchaseToken: t.purchaseId }
              : { transactionId: t.transactionId }),
          },
          () => t.finish(),
        );
      });
      await store.initialize([storePlatform]);
    },
    products() {
      return ids.map((id) => ({
        id,
        price: store.get(id, storePlatform)?.pricing?.price ?? null,
      }));
    },
    async order(productId) {
      const offer = store.get(productId, storePlatform)?.getOffer();
      if (!offer) return { cancelled: false, error: "This plan isn't available in the store yet." };
      const err = await offer.order();
      if (!err) return { cancelled: false };
      if (err.code === cdv.ErrorCode.PAYMENT_CANCELLED) return { cancelled: true };
      return { cancelled: false, error: err.message || "The store couldn't start the purchase." };
    },
    async restore() {
      await store.restorePurchases();
    },
  };
}

export async function verifyStorePurchase(proof: StorePurchaseProof): Promise<StoreVerifyResult> {
  const { data, error } = await supabase.functions.invoke("store-purchase-verify", {
    body: proof,
  });
  if (error) return { ok: false, error: await getFunctionErrorMessage(error) };
  const d = (data ?? {}) as StoreVerifyResult;
  return d.ok ? d : { ok: false, error: d.error ?? "The purchase couldn't be confirmed." };
}

type Waiter = (o: StorePurchaseOutcome) => void;

/**
 * One store session per app launch. Created by `getStoreBilling()`; tests
 * build it directly with a fake adapter and verifier.
 */
export class StoreBilling {
  private ready: Promise<void> | null = null;
  private waiters = new Map<string, Waiter>();
  private inFlight: string | null = null;

  constructor(
    private adapter: StoreAdapter,
    private verify: (p: StorePurchaseProof) => Promise<StoreVerifyResult> = verifyStorePurchase,
  ) {}

  get platform(): NativePlatform {
    return this.adapter.platform;
  }

  /** Safe to call repeatedly; the store is set up once per account. */
  init(accountId: string): Promise<void> {
    if (!this.ready) {
      this.ready = this.adapter
        .init(STORE_PRODUCT_IDS, accountId, (proof, finish) => {
          void this.handleApproved(proof, finish);
        })
        .catch((e) => {
          this.ready = null;
          throw e;
        });
    }
    return this.ready;
  }

  products(): StoreProductInfo[] {
    return this.adapter.products();
  }

  private async handleApproved(proof: StorePurchaseProof, finish: () => Promise<void>) {
    const result = await this.verify(proof);
    const waiter = this.waiters.get(proof.productId);
    this.waiters.delete(proof.productId);
    if (result.ok) {
      // Acknowledge only after the plan is granted on our side.
      await finish().catch(() => {});
      waiter?.({ ok: true, plan: result.plan ?? "", paidUntil: result.paidUntil ?? null });
    } else {
      waiter?.({ ok: false, error: result.error ?? "The purchase couldn't be confirmed." });
    }
  }

  async purchase(
    plan: string,
    cycle: BillingCycle,
    accountId: string,
  ): Promise<StorePurchaseOutcome> {
    if (!isStorePlan(plan)) {
      return { ok: false, error: "This plan can't be bought in the app." };
    }
    if (this.inFlight) {
      return { ok: false, error: "A purchase is already in progress." };
    }
    const productId = storeProductId(plan, cycle);
    this.inFlight = productId;
    try {
      await this.init(accountId);
      const done = new Promise<StorePurchaseOutcome>((resolve) =>
        this.waiters.set(productId, resolve),
      );
      const started = await this.adapter.order(productId);
      if (started.cancelled || started.error) {
        this.waiters.delete(productId);
        return started.cancelled
          ? { ok: false, cancelled: true, error: "Purchase cancelled." }
          : { ok: false, error: started.error! };
      }
      return await done;
    } catch (e) {
      this.waiters.delete(productId);
      return {
        ok: false,
        error: e instanceof Error ? e.message : `${storeName(this.platform)} isn't available right now.`,
      };
    } finally {
      this.inFlight = null;
    }
  }

  /** "Restore purchases": the store re-reports owned plans through onApproved. */
  async restore(accountId: string): Promise<void> {
    await this.init(accountId);
    await this.adapter.restore();
  }
}

let shared: StoreBilling | null | undefined;

/** The app's store session, or null on the web / when the plugin is missing. */
export function getStoreBilling(): StoreBilling | null {
  if (shared !== undefined) return shared;
  const platform = getNativePlatform();
  const adapter = platform ? createCdvPurchaseAdapter(platform) : null;
  shared = adapter ? new StoreBilling(adapter) : null;
  return shared;
}

/** Tests only. */
export function resetStoreBillingForTests(): void {
  shared = undefined;
}
