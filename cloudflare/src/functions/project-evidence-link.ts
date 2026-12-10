// =========================================================
// Ported: project-evidence-link
//
// Verification found the storage signing endpoint serving an object to a signed
// in user who was not a project member, so access is decided here, before any
// link exists: the caller must be the project owner, an active participant, or
// an administrator. The link is short lived and scoped to one attachment row, so
// an arbitrary storage path cannot be signed.
//
// One identity call, four reads and one signature: all I/O.
// =========================================================

import { json, type EdgeEnv, type EdgeHandler } from "./runtime";
import { authUser, pgSelectOne, rest, signStorageUrl } from "./postgrest";
import type { PortedFunction } from "./registry";

const BUCKET = "project-evidence";
const TTL_SECONDS = 120;

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  if (request.method !== "POST") {
    return json({ ok: false, error: "Use POST." }, 405, cors);
  }
  if (!rest(env)) {
    return json({ ok: false, error: "Service is not configured." }, 500, cors);
  }

  const user = await authUser(env, request.headers.get("authorization") ?? "");
  if (!user) {
    return json({ ok: false, error: "Sign in to open project evidence." }, 401, cors);
  }

  let attachmentId = "";
  try {
    const body = (await request.json()) as { attachmentId?: unknown };
    attachmentId = String(body?.attachmentId ?? "");
  } catch {
    return json({ ok: false, error: "Send an attachmentId." }, 400, cors);
  }
  if (!attachmentId) {
    return json({ ok: false, error: "Send an attachmentId." }, 400, cors);
  }

  const attachment = await pgSelectOne(
    env,
    "project_attachments",
    `select=id,project_id,storage_path,deleted_at&id=eq.${encodeURIComponent(attachmentId)}`,
  );

  // Deleted and unknown evidence answer the same way, so ids cannot be probed.
  if (!attachment || attachment.deleted_at) {
    return json({ ok: false, error: "Evidence not found." }, 404, cors);
  }

  const projectId = String(attachment.project_id ?? "");
  const [membership, project, profile] = await Promise.all([
    pgSelectOne(
      env,
      "project_members",
      `select=role,status&project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(user.id)}`,
    ),
    pgSelectOne(env, "contractor_projects", `select=user_id&id=eq.${encodeURIComponent(projectId)}`),
    pgSelectOne(env, "profiles", `select=role&id=eq.${encodeURIComponent(user.id)}`),
  ]);

  const isOwner = project?.user_id === user.id;
  const isMember = membership?.status === "active";
  const isAdmin = profile?.role === "admin";
  if (!isOwner && !isMember && !isAdmin) {
    return json(
      { ok: false, error: "You do not have access to this project's evidence." },
      403,
      cors,
    );
  }

  const url = await signStorageUrl(env, BUCKET, String(attachment.storage_path ?? ""), TTL_SECONDS);
  if (!url) {
    return json({ ok: false, error: "Could not open that evidence right now." }, 502, cors);
  }

  return json({ ok: true, url, expiresIn: TTL_SECONDS }, 200, cors);
};

export const projectEvidenceLinkConfig: PortedFunction = {
  name: "project-evidence-link",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
