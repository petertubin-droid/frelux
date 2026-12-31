/**
 * Where a homeowner's build trackers live.
 *
 * Signed out: in this browser, receipts included (shrunk to a phone-photo
 * size so a few dozen fit). Signed in: in their account, with receipts in a
 * private bucket only they can open, so the ledger follows them to any device
 * and a lost phone does not lose the record of what was paid.
 *
 * A tracker started on the device moves into the account whole when its
 * owner signs in. If the account cannot be reached the device copy is kept
 * and the page says so: nothing is ever dropped silently.
 */
import { supabase } from "@/lib/supabase";
import {
  newId,
  parseTracker,
  type BuildTracker,
  type ReceiptRef,
} from "./build-tracker";

export const LOCAL_KEY = "frelux:build-trackers:v1";
export const TRACKER_TABLE = "build_trackers";
export const RECEIPT_BUCKET = "build-receipts";
export const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;
export const RECEIPT_LINK_TTL_SECONDS = 600;
/** A receipt kept on the device is shrunk to about this many pixels on its long side. */
export const LOCAL_RECEIPT_MAX_PX = 1400;
/** A PDF receipt kept on the device must already be small. */
export const LOCAL_PDF_MAX_BYTES = 700 * 1024;

const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
};

const storage = (): Storage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

// ── This device ──

export function loadLocalTrackers(): BuildTracker[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(LOCAL_KEY);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    return Array.isArray(list)
      ? list.map(parseTracker).filter((t): t is BuildTracker => t !== null)
      : [];
  } catch {
    return [];
  }
}

export class StorageFullError extends Error {
  constructor() {
    super(
      "This device's storage for Frelux is full, so the last change was not saved. Sign in to keep your build in your account, or remove some receipt photos.",
    );
    this.name = "StorageFullError";
  }
}

export function saveLocalTrackers(trackers: BuildTracker[]): void {
  const store = storage();
  if (!store)
    throw new Error(
      "This browser is not letting Frelux save anything (private mode?). Sign in to keep your build.",
    );
  try {
    store.setItem(LOCAL_KEY, JSON.stringify(trackers));
  } catch {
    throw new StorageFullError();
  }
}

export function upsertLocalTracker(tracker: BuildTracker): void {
  const list = loadLocalTrackers().filter((item) => item.id !== tracker.id);
  saveLocalTrackers([tracker, ...list]);
}

export function removeLocalTracker(id: string): void {
  saveLocalTrackers(loadLocalTrackers().filter((item) => item.id !== id));
}

// ── The owner's account ──

interface TrackerRow {
  id: string;
  user_id: string;
  name: string;
  doc: unknown;
  updated_at: string;
}

const accountError = (action: string, message?: string) =>
  new Error(
    `Could not ${action} your account${message ? `: ${message}` : ""}.`,
  );

export async function loadAccountTrackers(
  userId: string,
): Promise<BuildTracker[]> {
  const { data, error } = await supabase
    .from(TRACKER_TABLE)
    .select("id, user_id, name, doc, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw accountError("load builds from", error.message);
  return ((data ?? []) as TrackerRow[])
    .map((row) => parseTracker(row.doc))
    .filter((t): t is BuildTracker => t !== null);
}

/**
 * Thrown when the build in the account is no longer the version this tab
 * last saw: another device or tab saved it first. Nothing was overwritten.
 */
export class TrackerConflictError extends Error {
  constructor() {
    super(
      "This build was changed on another device or tab, so your last change was not saved over it. The latest version is now showing: please record that change again.",
    );
    this.name = "TrackerConflictError";
  }
}

/**
 * Saves a build to the account without ever overwriting a newer copy.
 *
 * The ledger is one document, so a blind overwrite from a stale tab would
 * erase every payment recorded elsewhere since that tab loaded. Instead:
 * - `baseVersion` undefined: the build is new to the account, so it is
 *   inserted, and an existing row with the same id is a conflict.
 * - `baseVersion` set: the row is updated only while its stored version
 *   (doc.updatedAt) still equals it. The check runs inside the UPDATE, so two
 *   writers racing cannot both win.
 */
export async function saveAccountTracker(
  userId: string,
  tracker: BuildTracker,
  baseVersion?: string,
): Promise<void> {
  const row = {
    name: tracker.name.slice(0, 200) || "My build",
    doc: tracker,
  };
  if (baseVersion === undefined) {
    const { error } = await supabase
      .from(TRACKER_TABLE)
      .insert({ id: tracker.id, user_id: userId, ...row });
    if (error?.code === "23505") throw new TrackerConflictError();
    if (error) throw accountError("save this build to", error.message);
    return;
  }
  const { data, error } = await supabase
    .from(TRACKER_TABLE)
    .update(row)
    .eq("id", tracker.id)
    .eq("user_id", userId)
    .eq("doc->>updatedAt", baseVersion)
    .select("id");
  if (error) throw accountError("save this build to", error.message);
  if (!data || data.length === 0) throw new TrackerConflictError();
}

export async function deleteAccountTracker(
  userId: string,
  tracker: BuildTracker,
): Promise<void> {
  const paths = tracker.expenses
    .map((expense) => expense.receipt?.path)
    .filter((path): path is string => !!path);
  // The row goes first: if that fails the build and every receipt are still
  // there. Receipts are removed only once nothing points at them.
  const { error } = await supabase
    .from(TRACKER_TABLE)
    .delete()
    .eq("id", tracker.id)
    .eq("user_id", userId);
  if (error) throw accountError("delete this build from", error.message);
  if (paths.length) await supabase.storage.from(RECEIPT_BUCKET).remove(paths);
}

/**
 * Moves device trackers into the account. A device receipt goes up to the
 * private bucket on the way. Returns the ids that moved; any that failed stay
 * on the device to try again.
 */
export async function moveLocalTrackersToAccount(
  userId: string,
): Promise<{ moved: string[]; failed: string[] }> {
  const moved: string[] = [];
  const failed: string[] = [];
  for (const tracker of loadLocalTrackers()) {
    try {
      const expenses = [];
      for (const expense of tracker.expenses) {
        if (expense.receipt?.dataUrl && !expense.receipt.path) {
          const blob = await (await fetch(expense.receipt.dataUrl)).blob();
          const file = new File([blob], expense.receipt.name, {
            type: blob.type || expense.receipt.type,
          });
          const receipt = await uploadAccountReceipt(userId, tracker.id, file);
          expenses.push({ ...expense, receipt });
        } else expenses.push(expense);
      }
      // Inserted, never upserted: if the account already holds this build,
      // the device copy stays put rather than overwrite the account's.
      await saveAccountTracker(userId, {
        ...tracker,
        expenses,
        updatedAt: new Date().toISOString(),
      });
      moved.push(tracker.id);
    } catch {
      failed.push(tracker.id);
    }
  }
  if (moved.length)
    saveLocalTrackers(loadLocalTrackers().filter((t) => !moved.includes(t.id)));
  return { moved, failed };
}

// ── Receipts ──

export function checkReceiptFile(file: File): string {
  const ext = RECEIPT_TYPES[file.type];
  if (!ext) throw new Error("Attach a JPG, PNG, WebP or HEIC photo, or a PDF.");
  if (file.size > RECEIPT_MAX_BYTES)
    throw new Error(
      "That receipt is larger than 8 MB. Take a smaller photo and try again.",
    );
  return ext;
}

export async function uploadAccountReceipt(
  userId: string,
  trackerId: string,
  file: File,
): Promise<ReceiptRef> {
  const ext = checkReceiptFile(file);
  const path = `${userId}/${trackerId}/${newId("r").slice(2)}.${ext}`;
  const { error } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`Could not upload the receipt: ${error.message}`);
  return { name: file.name, type: file.type, path };
}

export async function removeAccountReceipt(path: string): Promise<void> {
  await supabase.storage.from(RECEIPT_BUCKET).remove([path]);
}

export async function receiptLink(receipt: ReceiptRef): Promise<string> {
  if (receipt.dataUrl) return receipt.dataUrl;
  if (!receipt.path) throw new Error("This receipt has no file.");
  const { data, error } = await supabase.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(receipt.path, RECEIPT_LINK_TTL_SECONDS);
  if (error || !data?.signedUrl)
    throw new Error(
      `Could not open the receipt: ${error?.message ?? "no link returned"}`,
    );
  return data.signedUrl;
}

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The receipt could not be read."));
    reader.readAsDataURL(blob);
  });

/**
 * A receipt kept on the device: photos shrunk to a readable size as JPEG,
 * small PDFs kept as they are. A big PDF needs an account.
 */
export async function localReceipt(
  file: File,
  shrink: (file: File) => Promise<Blob> = shrinkPhoto,
): Promise<ReceiptRef> {
  checkReceiptFile(file);
  if (file.type === "application/pdf") {
    if (file.size > LOCAL_PDF_MAX_BYTES)
      throw new Error(
        "PDF receipts over 700 KB can only be kept in an account. Sign in, or attach a photo of the receipt instead.",
      );
    return {
      name: file.name,
      type: file.type,
      dataUrl: await readAsDataUrl(file),
    };
  }
  let blob: Blob = file;
  try {
    blob = await shrink(file);
  } catch {
    // HEIC and other photos some browsers can't draw are kept as they are.
  }
  return {
    name: file.name,
    type: blob.type || file.type,
    dataUrl: await readAsDataUrl(blob),
  };
}

export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    LOCAL_RECEIPT_MAX_PX / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("no blob"))),
      "image/jpeg",
      0.72,
    ),
  );
}

// ── Handing a quote's budget to the tracker ──

export const QUOTE_BUDGET_KEY = "frelux:quote-budget:v1";

export interface QuoteBudgetHandoff {
  label: string;
  currencyCode: string;
  marketCode: string;
  budgets: Record<string, number>;
  /** Quote money with no stage, kept as the tracker's contingency line. */
  unassigned: number;
  /** The project the quote is for, to name the tracker. */
  projectName?: string;
}

export function saveQuoteBudget(handoff: QuoteBudgetHandoff): boolean {
  try {
    window.sessionStorage.setItem(QUOTE_BUDGET_KEY, JSON.stringify(handoff));
    return true;
  } catch {
    return false;
  }
}

export function takeQuoteBudget(): QuoteBudgetHandoff | null {
  try {
    const raw = window.sessionStorage.getItem(QUOTE_BUDGET_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as QuoteBudgetHandoff;
    if (!data || typeof data.budgets !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

export function clearQuoteBudget(): void {
  try {
    window.sessionStorage.removeItem(QUOTE_BUDGET_KEY);
  } catch {
    /* nothing to clear */
  }
}
