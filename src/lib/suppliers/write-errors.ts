/**
 * The database allows one supplier profile per account per market
 * (`supplier_profiles_user_market_key`, migration 20261223070000). When a
 * second tab or a late retry hits that rule, say so plainly instead of showing
 * Postgres's duplicate-key text. Kept free of the Supabase client so both the
 * eager and the lazily-loaded supplier modules can use it.
 */
export const SUPPLIER_USER_MARKET_KEY = "supplier_profiles_user_market_key";
export const SUPPLIER_SLUG_KEY = "supplier_profiles_public_slug_key";

export function describeSupplierWriteError(error: {
  message?: string | null;
  code?: string | null;
}): string {
  const message = error.message ?? "";
  if (message.includes(SUPPLIER_USER_MARKET_KEY)) {
    return "This account already has a supplier profile in this market, so a second one was not created.";
  }
  if (message.includes(SUPPLIER_SLUG_KEY)) {
    return "Another supplier already uses this business name and city in this market. Add a branch or area to the name and try again.";
  }
  if (error.code === "23505") {
    return "This supplier profile already exists, so a second one was not created.";
  }
  return message || "Supplier profile was not saved.";
}
