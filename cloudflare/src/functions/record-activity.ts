// =========================================================
// Ported: record-activity
//
// Records one activity for the signed-in user, which is what moves a streak, and
// optionally moves a mission task forward. The identity is the caller's verified
// token, never a user id in the body: an endpoint that trusted the body would let
// anyone advance anyone's streak.
//
// One identity call and three database function calls: all I/O, no computation.
// =========================================================

import {
  checkRateLimit,
  clientKey,
  json,
  type EdgeEnv,
  type EdgeHandler,
} from "./runtime";
import { GENERAL_RATE_LIMIT, authUser, pgRpc, rest } from "./postgrest";
import type { PortedFunction } from "./registry";

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  const limit = checkRateLimit(`activity:${clientKey(request)}`, GENERAL_RATE_LIMIT);
  if (!limit.allowed) {
    return json({ error: "Too many requests" }, 429, {
      ...cors,
      "retry-after": String(limit.retryAfterSeconds),
    });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405, cors);
  }
  if (!rest(env)) {
    return json({ error: "Server not configured", code: "CONFIG_ERROR" }, 500, cors);
  }

  const user = await authUser(env, request.headers.get("authorization") ?? "");
  if (!user) {
    return json({ error: "Unauthorized", code: "AUTH_REQUIRED" }, 401, cors);
  }

  let payload: {
    activityType?: string;
    activityData?: Record<string, unknown>;
    missionTaskType?: string;
  };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return json({ error: "Invalid JSON body", code: "BAD_REQUEST" }, 400, cors);
  }

  const activityType = payload.activityType;
  if (!activityType) {
    return json({ error: "activityType is required", code: "BAD_REQUEST" }, 400, cors);
  }

  await pgRpc(env, "generate_weekly_mission_if_needed", {});

  const streakData = await pgRpc(env, "record_activity", {
    p_user_id: user.id,
    p_activity_type: activityType,
    p_activity_data: payload.activityData ?? {},
  });
  const streakResult = Array.isArray(streakData)
    ? (streakData[0] as { streak_awarded?: number } | undefined)
    : undefined;

  let missionUpdated = false;
  if (payload.missionTaskType) {
    const missionData = await pgRpc(env, "update_mission_progress", {
      p_user_id: user.id,
      p_task_type: payload.missionTaskType,
      p_increment: 1,
    });
    const missionResult = Array.isArray(missionData)
      ? (missionData[0] as { success?: boolean } | undefined)
      : undefined;
    missionUpdated = missionResult?.success ?? false;
  }

  return json(
    {
      success: true,
      streakAwarded: streakResult?.streak_awarded ?? 0,
      missionUpdated,
    },
    200,
    cors,
  );
};

export const recordActivityConfig: PortedFunction = {
  name: "record-activity",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
