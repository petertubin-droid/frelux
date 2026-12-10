// =========================================================
// PostgREST, GoTrue and Storage over plain fetch.
//
// A port cannot import @supabase/supabase-js: it is a Node-oriented client that
// pulls a websocket transport the Worker does not need, and every call a port
// makes is one HTTP request anyway. These helpers are that request, so a port
// reads as the same sequence of reads and writes the Supabase function made.
//
// Every helper returns null (or false) instead of throwing on a transport
// failure, so a caller can answer with the same status the original function
// answered with, rather than a stack trace.
// =========================================================

import type { EdgeEnv } from "./runtime";

export interface RestTarget {
  base: string;
  key: string;
}

/** The project's REST base and service key, or null when either is missing. */
export function rest(env: EdgeEnv): RestTarget | null {
  const base =
    typeof env.SUPABASE_URL === "string" ? env.SUPABASE_URL.replace(/\/+$/, "") : "";
  const key =
    typeof env.SUPABASE_SERVICE_ROLE_KEY === "string"
      ? env.SUPABASE_SERVICE_ROLE_KEY
      : "";
  return base && key ? { base, key } : null;
}

function headers(target: RestTarget, extra: Record<string, string> = {}) {
  return {
    apikey: target.key,
    authorization: `Bearer ${target.key}`,
    "content-type": "application/json",
    ...extra,
  };
}

/** A PostgREST read. `query` is the raw query string, e.g. "id=eq.1&select=id". */
export async function pgSelect(
  env: EdgeEnv,
  table: string,
  query: string,
): Promise<unknown[] | null> {
  const target = rest(env);
  if (!target) return null;
  try {
    const res = await fetch(`${target.base}/rest/v1/${table}?${query}`, {
      headers: headers(target),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as unknown;
    return Array.isArray(rows) ? rows : [];
  } catch {
    return null;
  }
}

/** The first row of a read, or null. Mirrors `.maybeSingle()`. */
export async function pgSelectOne(
  env: EdgeEnv,
  table: string,
  query: string,
): Promise<Record<string, unknown> | null> {
  const rows = await pgSelect(env, table, query);
  const first = rows?.[0];
  return first && typeof first === "object" ? (first as Record<string, unknown>) : null;
}

export async function pgInsert(
  env: EdgeEnv,
  table: string,
  rows: unknown,
): Promise<boolean> {
  const target = rest(env);
  if (!target) return false;
  try {
    const res = await fetch(`${target.base}/rest/v1/${table}`, {
      method: "POST",
      headers: headers(target, { prefer: "return=minimal" }),
      body: JSON.stringify(rows),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pgUpdate(
  env: EdgeEnv,
  table: string,
  patch: Record<string, unknown>,
  query: string,
): Promise<boolean> {
  const target = rest(env);
  if (!target) return false;
  try {
    const res = await fetch(`${target.base}/rest/v1/${table}?${query}`, {
      method: "PATCH",
      headers: headers(target, { prefer: "return=minimal" }),
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** A delete that reports how many rows went, for a retention sweep. */
export async function pgDelete(
  env: EdgeEnv,
  table: string,
  query: string,
): Promise<{ ok: boolean; count: number }> {
  const target = rest(env);
  if (!target) return { ok: false, count: 0 };
  try {
    const res = await fetch(`${target.base}/rest/v1/${table}?${query}`, {
      method: "DELETE",
      headers: headers(target, { prefer: "count=exact" }),
    });
    if (!res.ok) return { ok: false, count: 0 };
    const range = res.headers.get("content-range") ?? "";
    const total = Number(range.split("/")[1] ?? "0");
    return { ok: true, count: Number.isFinite(total) ? total : 0 };
  } catch {
    return { ok: false, count: 0 };
  }
}

/** A database function call. Returns its JSON result, or null on failure. */
export async function pgRpc(
  env: EdgeEnv,
  fn: string,
  args: Record<string, unknown>,
): Promise<unknown | null> {
  const target = rest(env);
  if (!target) return null;
  try {
    const res = await fetch(`${target.base}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: headers(target),
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

/** The verified user behind an Authorization header, or null. */
export async function authUser(
  env: EdgeEnv,
  authorization: string,
): Promise<{ id: string } | null> {
  const target = rest(env);
  const token = /^Bearer\s+(.+)$/i.exec(authorization.trim())?.[1]?.trim();
  if (!target || !token) return null;
  try {
    const res = await fetch(`${target.base}/auth/v1/user`, {
      headers: { apikey: target.key, authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { id?: string };
    return typeof body.id === "string" && body.id ? { id: body.id } : null;
  } catch {
    return null;
  }
}

/** A short-lived signed URL for one object, or null. */
export async function signStorageUrl(
  env: EdgeEnv,
  bucket: string,
  path: string,
  ttlSeconds: number,
): Promise<string | null> {
  const target = rest(env);
  if (!target) return null;
  try {
    const res = await fetch(
      `${target.base}/storage/v1/object/sign/${bucket}/${path.replace(/^\/+/, "")}`,
      {
        method: "POST",
        headers: headers(target),
        body: JSON.stringify({ expiresIn: ttlSeconds }),
      },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { signedURL?: string; signedUrl?: string };
    const signed = body.signedURL ?? body.signedUrl;
    return signed ? `${target.base}/storage/v1${signed.startsWith("/") ? "" : "/"}${signed}` : null;
  } catch {
    return null;
  }
}

/** Remove objects from a bucket. True when the bucket accepted the delete. */
export async function removeStorageObjects(
  env: EdgeEnv,
  bucket: string,
  paths: readonly string[],
): Promise<boolean> {
  const target = rest(env);
  if (!target || paths.length === 0) return paths.length === 0;
  try {
    const res = await fetch(`${target.base}/storage/v1/object/${bucket}`, {
      method: "DELETE",
      headers: headers(target),
      body: JSON.stringify({ prefixes: paths }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** General-purpose limit shared by the intake endpoints: 60 a minute. */
export const GENERAL_RATE_LIMIT = { maxRequests: 60, windowMs: 60_000 };
