/**
 * FRELUX Discussions: data access.
 *
 * Every read goes through the read-model functions in
 * supabase/migrations/20270102220000_discussion_read_model.sql, so a board page
 * is one round trip and the author badge is decided by the server from Pro
 * Connect and Marketplace records. Every write is a table operation, so RLS
 * applies: nothing here can post as somebody else or move a counter.
 *
 * No demo threads, no placeholder prices. An empty board renders as empty.
 */
import * as supabaseEnv from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { uploadStoredFile } from "@/lib/storage/files";
import { compressDiscussionImage } from "@/lib/discussions-images";
import {
  slugifyTitle,
  validateReplyInput,
  validateThreadInput,
} from "@/lib/discussions-content";
import type {
  DiscussionAuthor,
  DiscussionBoard,
  DiscussionCountry,
  DiscussionLocation,
  DiscussionReplyWithAuthor,
  DiscussionSort,
  DiscussionThread,
  DiscussionThreadFilters,
  DiscussionThreadInput,
  DiscussionThreadWithAuthor,
} from "@/types/discussions";

export const DISCUSSION_BUCKET = "discussion-attachments";

/**
 * Whether a Supabase connection exists.
 *
 * Read defensively: a test that mocks the client module without the flag should
 * see an empty board, not an exception thrown from a widget on another page.
 */
function isConfigured(): boolean {
  try {
    return Boolean(
      (supabaseEnv as { isSupabaseConfigured?: boolean }).isSupabaseConfigured,
    );
  } catch {
    return false;
  }
}

function requireConfigured(): string | null {
  return isConfigured() ? null : "Discussions need a connection to FRELUX.";
}

type Row = Record<string, unknown>;

function author(row: Row): DiscussionAuthor | null {
  const id = row.author_id as string | undefined;
  if (!id) return null;
  return {
    id,
    full_name: (row.author_name as string | null) ?? null,
    avatar_url: (row.author_avatar as string | null) ?? null,
    badge: (row.author_badge as string | null) ?? null,
    pro_slug: (row.author_pro_slug as string | null) ?? null,
    supplier_slug: (row.author_supplier_slug as string | null) ?? null,
  };
}

function toThread(row: Row): DiscussionThreadWithAuthor {
  return {
    id: row.id as string,
    country_code: row.country_code as string,
    board_id: (row.board_id as string) ?? "",
    author_id: (row.author_id as string) ?? "",
    title: row.title as string,
    slug: row.slug as string,
    body: row.body as string,
    location_slug: (row.location_slug as string | null) ?? null,
    reply_count: Number(row.reply_count ?? 0),
    vote_score: Number(row.vote_score ?? 0),
    view_count: Number(row.view_count ?? 0),
    is_pinned: Boolean(row.is_pinned),
    is_locked: Boolean(row.is_locked),
    is_deleted: Boolean(row.is_deleted),
    indexable: Boolean(row.indexable),
    last_activity_at:
      (row.last_activity_at as string) ?? (row.created_at as string),
    created_at: row.created_at as string,
    updated_at: (row.updated_at as string) ?? (row.created_at as string),
    author: author(row),
    board: row.board_slug
      ? {
          slug: row.board_slug as string,
          name: (row.board_name as string) ?? "",
          tool_slug: (row.board_tool_slug as string | null) ?? null,
          tool_label: (row.board_tool_label as string | null) ?? null,
        }
      : null,
    location_name: (row.location_name as string | null) ?? null,
    cover_path: (row.cover_path as string | null) ?? null,
  };
}

// =========================================================
// Catalogue
// =========================================================
export async function listCountries(): Promise<DiscussionCountry[]> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase
    .from("discussion_countries")
    .select("code,name,slug,status,default_currency,sort_order")
    .order("sort_order");
  if (error) return [];
  return (data ?? []) as DiscussionCountry[];
}

export async function listBoards(
  countryCode: string,
): Promise<DiscussionBoard[]> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase
    .from("discussion_boards")
    .select(
      "id,country_code,slug,name,description,tool_slug,tool_label,sort_order,is_active",
    )
    .eq("country_code", countryCode.toUpperCase())
    .eq("is_active", true)
    .order("sort_order");
  if (error) return [];
  return (data ?? []) as DiscussionBoard[];
}

export async function listLocations(
  countryCode: string,
): Promise<DiscussionLocation[]> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase
    .from("discussion_locations")
    .select("id,country_code,slug,name,kind,sort_order")
    .eq("country_code", countryCode.toUpperCase())
    .order("sort_order");
  if (error) return [];
  return (data ?? []) as DiscussionLocation[];
}

export interface BoardOverviewRow {
  board_id: string;
  slug: string;
  name: string;
  description: string;
  tool_slug: string | null;
  tool_label: string | null;
  thread_count: number;
  reply_count: number;
  last_activity_at: string | null;
  latest_thread_title: string | null;
  latest_thread_slug: string | null;
}

export async function getBoardOverview(
  countryCode: string,
): Promise<BoardOverviewRow[]> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase.rpc("discussion_board_overview", {
    p_country: countryCode,
  });
  if (error) return [];
  return ((data ?? []) as BoardOverviewRow[]).map((row) => ({
    ...row,
    thread_count: Number(row.thread_count ?? 0),
    reply_count: Number(row.reply_count ?? 0),
  }));
}

// =========================================================
// Threads
// =========================================================
export async function listThreads(
  filters: DiscussionThreadFilters,
): Promise<{ threads: DiscussionThreadWithAuthor[]; total: number }> {
  if (requireConfigured()) return { threads: [], total: 0 };
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? 20));
  const { data, error } = await supabase.rpc("discussion_thread_list", {
    p_country: filters.countryCode,
    p_board: filters.boardSlug ?? null,
    p_location: filters.locationSlug ?? null,
    p_search: filters.search?.trim() ? filters.search.trim() : null,
    p_sort: (filters.sort ?? "latest") satisfies DiscussionSort,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) return { threads: [], total: 0 };
  const rows = (data ?? []) as Row[];
  return {
    threads: rows.map(toThread),
    total: rows.length ? Number(rows[0].total_count ?? rows.length) : 0,
  };
}

export async function getThreadBySlug(
  countrySlug: string,
  boardSlug: string,
  threadSlug: string,
): Promise<DiscussionThreadWithAuthor | null> {
  if (requireConfigured()) return null;
  const { data, error } = await supabase.rpc("discussion_thread_by_slug", {
    p_country: countrySlug,
    p_board: boardSlug,
    p_slug: threadSlug,
  });
  if (error) return null;
  const row = ((data ?? []) as Row[])[0];
  return row ? toThread(row) : null;
}

export async function listReplies(
  threadId: string,
): Promise<DiscussionReplyWithAuthor[]> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase.rpc("discussion_thread_replies", {
    p_thread: threadId,
  });
  if (error) return [];
  return ((data ?? []) as Row[]).map((row) => ({
    id: row.id as string,
    thread_id: threadId,
    author_id: (row.author_id as string) ?? "",
    parent_reply_id: (row.parent_reply_id as string | null) ?? null,
    body: row.body as string,
    vote_score: Number(row.vote_score ?? 0),
    is_deleted: false,
    created_at: row.created_at as string,
    updated_at: row.created_at as string,
    author: author(row),
  }));
}

export async function trendingThreads(
  countryCode = "NG",
  limit = 5,
): Promise<
  Array<{
    id: string;
    title: string;
    slug: string;
    board_slug: string;
    board_name: string;
    reply_count: number;
    location_name: string | null;
    last_activity_at: string;
  }>
> {
  if (requireConfigured()) return [];
  const { data, error } = await supabase.rpc("discussion_trending", {
    p_country: countryCode,
    p_limit: limit,
  });
  if (error) return [];
  return ((data ?? []) as Row[]).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    slug: row.slug as string,
    board_slug: row.board_slug as string,
    board_name: row.board_name as string,
    reply_count: Number(row.reply_count ?? 0),
    location_name: (row.location_name as string | null) ?? null,
    last_activity_at: row.last_activity_at as string,
  }));
}

export async function registerThreadView(threadId: string): Promise<void> {
  if (requireConfigured()) return;
  await supabase.rpc("discussion_register_view", { p_thread: threadId });
}

// =========================================================
// Writes
// =========================================================
export interface CreateThreadResult {
  thread: Pick<DiscussionThread, "id" | "slug" | "title" | "board_id"> | null;
  error: string | null;
}

export async function createThread(
  input: DiscussionThreadInput,
  authorId: string,
): Promise<CreateThreadResult> {
  const configError = requireConfigured();
  if (configError) return { thread: null, error: configError };
  const errors = validateThreadInput(input);
  if (errors.length) return { thread: null, error: errors[0] };

  const baseSlug = slugifyTitle(input.title);
  // The slug is part of the URL a reader may share, so a clash adds a suffix
  // rather than overwriting another thread's address.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${attempt + 1}`;
    const { data, error } = await supabase
      .from("discussion_threads")
      .insert({
        country_code: input.countryCode.toUpperCase(),
        board_id: input.boardId,
        author_id: authorId,
        title: input.title.trim(),
        slug,
        body: input.body.trim(),
        location_slug: input.locationSlug || null,
      })
      .select("id,slug,title,board_id")
      .single();
    if (!error) {
      return { thread: data as CreateThreadResult["thread"], error: null };
    }
    if (error.code !== "23505") {
      return { thread: null, error: error.message };
    }
  }
  return {
    thread: null,
    error: "Could not build a unique address for this thread.",
  };
}

export async function attachThreadImages(
  threadId: string,
  authorId: string,
  images: Array<{
    path: string;
    width: number;
    height: number;
    byteSize: number;
  }>,
): Promise<string | null> {
  if (!images.length) return null;
  const { error } = await supabase.from("discussion_attachments").insert(
    images.map((image) => ({
      thread_id: threadId,
      uploaded_by: authorId,
      storage_path: image.path,
      width: image.width,
      height: image.height,
      byte_size: image.byteSize,
    })),
  );
  return error ? error.message : null;
}

export async function createReply(
  threadId: string,
  body: string,
  authorId: string,
  parentReplyId?: string | null,
): Promise<{ id: string | null; error: string | null }> {
  const configError = requireConfigured();
  if (configError) return { id: null, error: configError };
  const errors = validateReplyInput({ body });
  if (errors.length) return { id: null, error: errors[0] };
  const { data, error } = await supabase
    .from("discussion_replies")
    .insert({
      thread_id: threadId,
      author_id: authorId,
      body: body.trim(),
      parent_reply_id: parentReplyId ?? null,
    })
    .select("id")
    .single();
  if (error) return { id: null, error: error.message };
  return { id: (data as { id: string }).id, error: null };
}

export async function voteOnTarget(params: {
  targetType: "thread" | "reply";
  targetId: string;
  userId: string;
  value: 1 | -1;
  previous?: 1 | -1 | 0;
}): Promise<string | null> {
  const configError = requireConfigured();
  if (configError) return configError;
  const { targetType, targetId, userId, value, previous = 0 } = params;
  if (previous === value) {
    const { error } = await supabase
      .from("discussion_votes")
      .delete()
      .eq("user_id", userId)
      .eq("target_type", targetType)
      .eq("target_id", targetId);
    return error ? error.message : null;
  }
  const { error } = await supabase
    .from("discussion_votes")
    .upsert(
      { user_id: userId, target_type: targetType, target_id: targetId, value },
      { onConflict: "user_id,target_type,target_id" },
    );
  return error ? error.message : null;
}

export async function reportTarget(params: {
  targetType: "thread" | "reply";
  targetId: string;
  reporterId: string;
  reason: string;
}): Promise<string | null> {
  const configError = requireConfigured();
  if (configError) return configError;
  const { error } = await supabase.from("discussion_reports").insert({
    reporter_id: params.reporterId,
    target_type: params.targetType,
    target_id: params.targetId,
    reason: params.reason.trim(),
  });
  if (!error) return null;
  if (error.code === "23505") return "You have already reported this.";
  return error.message;
}

// =========================================================
// Photos
// =========================================================
export interface UploadedDiscussionImage {
  path: string;
  width: number;
  height: number;
  byteSize: number;
  error: string | null;
}

/**
 * Compresses on the device, then uploads.
 *
 * Phase 2 asks for photos that load on a mobile network, so the shrink happens
 * before the bytes leave the phone: a 4 MB camera JPEG becomes a ~120 KB webp.
 */
export async function uploadDiscussionImage(params: {
  file: File;
  userId: string;
  threadId: string;
}): Promise<UploadedDiscussionImage> {
  const empty = { path: "", width: 0, height: 0, byteSize: 0 };
  const configError = requireConfigured();
  if (configError) return { ...empty, error: configError };

  const compressed = await compressDiscussionImage(params.file);
  if (compressed.error || !compressed.blob) {
    return {
      ...empty,
      error: compressed.error ?? "That photo could not be prepared.",
    };
  }

  const name = `${crypto.randomUUID()}.webp`;
  const path = `${params.userId}/${params.threadId}/${name}`;
  const uploaded = await uploadStoredFile({
    bucket: DISCUSSION_BUCKET,
    file: compressed.blob,
    path,
    contentType: "image/webp",
    filename: name,
  });
  if (uploaded.error) return { ...empty, error: uploaded.error };

  return {
    path: uploaded.path,
    width: compressed.width,
    height: compressed.height,
    byteSize: compressed.blob.size,
    error: null,
  };
}

/** A public URL for an attachment, since the bucket is public by design. */
export function discussionAttachmentUrl(
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}/storage/v1/object/public/${DISCUSSION_BUCKET}/${path}`;
}

/**
 * Where an old Discussions address moved, or null. Boards and starting threads
 * were renamed for search (20270103090000); a link or bookmark to the old URL
 * still lands on the right page.
 */
export async function resolveDiscussionRedirect(
  path: string,
): Promise<string | null> {
  const clean = String(path ?? "").replace(/\/+$/, "");
  if (!clean.startsWith("/discussions/")) return null;
  const { data, error } = await supabase
    .from("discussion_redirects")
    .select("to_path")
    .eq("from_path", clean)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { to_path: string }).to_path ?? null;
}
