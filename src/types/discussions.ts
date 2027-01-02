/**
 * FRELUX Discussions: database row shapes.
 *
 * These mirror supabase/migrations/20270102200000_discussions_foundation.sql.
 * Counters and `indexable` are trigger-maintained in the database and are only
 * read here; nothing in the client writes them.
 */

export type DiscussionCountryStatus = "live" | "coming_soon";

export interface DiscussionCountry {
  code: string;
  name: string;
  slug: string;
  status: DiscussionCountryStatus;
  default_currency: string;
  sort_order: number;
}

export interface DiscussionBoard {
  id: string;
  country_code: string;
  slug: string;
  name: string;
  description: string;
  tool_slug: string | null;
  tool_label: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface DiscussionLocation {
  id: string;
  country_code: string;
  slug: string;
  name: string;
  kind: "state" | "city" | "region";
  sort_order: number;
}

export interface DiscussionThread {
  id: string;
  country_code: string;
  board_id: string;
  author_id: string;
  title: string;
  slug: string;
  body: string;
  location_slug: string | null;
  reply_count: number;
  vote_score: number;
  view_count: number;
  is_pinned: boolean;
  is_locked: boolean;
  is_deleted: boolean;
  indexable: boolean;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

export interface DiscussionReply {
  id: string;
  thread_id: string;
  author_id: string;
  parent_reply_id: string | null;
  body: string;
  vote_score: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

/** The author columns a thread or reply list joins from profiles. */
export interface DiscussionAuthor {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  /** From discussion_author_badge(): moderator | verified_engineer | verified_supplier | null. */
  badge: string | null;
  pro_slug: string | null;
  supplier_slug: string | null;
}

export interface DiscussionThreadWithAuthor extends DiscussionThread {
  author: DiscussionAuthor | null;
  board?: Pick<
    DiscussionBoard,
    "slug" | "name" | "tool_slug" | "tool_label"
  > | null;
  location_name?: string | null;
  /** First image in the thread's attachments, for the list thumbnail. */
  cover_path?: string | null;
}

export interface DiscussionReplyWithAuthor extends DiscussionReply {
  author: DiscussionAuthor | null;
}

export type DiscussionSort = "latest" | "top" | "unanswered";

export interface DiscussionThreadFilters {
  countryCode: string;
  boardSlug?: string | null;
  locationSlug?: string | null;
  search?: string | null;
  sort?: DiscussionSort;
  page?: number;
  pageSize?: number;
}

export interface DiscussionThreadInput {
  countryCode: string;
  boardId: string;
  title: string;
  body: string;
  locationSlug?: string | null;
  attachments?: string[];
}

export interface DiscussionAttachment {
  id: string;
  thread_id: string;
  reply_id: string | null;
  uploaded_by: string;
  storage_path: string;
  width: number | null;
  height: number | null;
  byte_size: number | null;
  created_at: string;
}
