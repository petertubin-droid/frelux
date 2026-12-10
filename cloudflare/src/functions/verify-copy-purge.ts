// =========================================================
// Ported: verify-copy-purge
//
// Deletes hosted copies whose retention has passed and clears the path on the
// record. The fingerprint and its OpenTimestamps proof are never touched: they
// are the permanent proof, and this endpoint only removes the convenience copy.
//
// Authorised by the operator secret or the service role key, so a scheduler can
// run it. Three PostgREST calls and one storage delete, all I/O.
// =========================================================

import { json, timingSafeEqual, type EdgeEnv, type EdgeHandler } from "./runtime";
import {
  pgSelect,
  pgUpdate,
  removeStorageObjects,
  rest,
} from "./postgrest";
import type { PortedFunction } from "./registry";

const BUCKET = "verify-copies";
const BATCH = 200;

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  if (request.method !== "POST") {
    return json({ error: "METHOD_NOT_ALLOWED" }, 405, cors);
  }

  const target = rest(env);
  if (!target) return json({ error: "VERIFICATION_SERVICE_UNAVAILABLE" }, 503, cors);

  const expected =
    typeof env.VERIFY_PURGE_SECRET === "string" ? env.VERIFY_PURGE_SECRET.trim() : "";
  const authorization = (request.headers.get("authorization") ?? "").trim();
  const presented = /^Bearer\s+(.+)$/i.exec(authorization)?.[1]?.trim() ?? "";
  const authorised =
    (expected.length > 0 && timingSafeEqual(presented, expected)) ||
    (presented.length > 0 && timingSafeEqual(presented, target.key));
  if (!authorised) return json({ error: "UNAUTHORISED" }, 401, cors);

  const now = new Date().toISOString();
  const rows = await pgSelect(
    env,
    "blockchain_document_records",
    `select=id,hosted_copy_path&hosted_copy_path=not.is.null&hosted_copy_expires_at=lte.${encodeURIComponent(now)}&limit=${BATCH}`,
  );
  if (rows === null) return json({ error: "LOOKUP_FAILED" }, 503, cors);

  const expired = rows as Array<{ id?: string; hosted_copy_path?: string | null }>;
  const paths = expired
    .map((row) => row.hosted_copy_path)
    .filter((path): path is string => typeof path === "string" && path.length > 0);

  if (paths.length > 0) {
    const removed = await removeStorageObjects(env, BUCKET, paths);
    if (!removed) return json({ error: "COPY_DELETE_FAILED" }, 503, cors);
  }

  const ids = expired.map((row) => row.id).filter((id): id is string => typeof id === "string");
  if (ids.length > 0) {
    const cleared = await pgUpdate(
      env,
      "blockchain_document_records",
      {
        hosted_copy_path: null,
        hosted_copy_deleted_at: now,
        updated_at: now,
      },
      `id=in.(${ids.map((id) => `"${id}"`).join(",")})`,
    );
    if (!cleared) return json({ error: "COPY_RECORD_FAILED" }, 503, cors);
  }

  return json(
    {
      success: true,
      expired_records: expired.length,
      copies_deleted: paths.length,
      retained: "fingerprints and OpenTimestamps proofs",
    },
    200,
    cors,
  );
};

export const verifyCopyPurgeConfig: PortedFunction = {
  name: "verify-copy-purge",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
