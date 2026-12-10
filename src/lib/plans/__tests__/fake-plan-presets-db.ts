/**
 * A small in-memory stand-in for the Supabase client, enough for the plan
 * preset store: from(table).select/insert/update/delete with eq, order,
 * single and maybeSingle, plus storage upload and getPublicUrl. It applies the
 * read policy the migration declares (non-admins see published rows only), so
 * a test can prove a draft never reaches a visitor.
 */
type Row = Record<string, unknown>;

export interface FakeDb {
  rows: Row[];
  uploads: Array<{ bucket: string; path: string; contentType?: string }>;
  admin: boolean;
  client: unknown;
}

export function createFakeDb(): FakeDb {
  const db: FakeDb = { rows: [], uploads: [], admin: true, client: null };
  let seq = 0;

  function query(table: string) {
    if (table !== "building_plan_presets") throw new Error(`unexpected table ${table}`);
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | null = null;
    const filters: Array<[string, unknown]> = [];
    let mode: "many" | "single" | "maybe" = "many";

    const visible = () => db.rows.filter((row) => db.admin || row.status === "published");
    const run = () => {
      const now = new Date(Date.UTC(2026, 11, 10, 12, 0, seq++)).toISOString();
      if ((op === "insert" || op === "update" || op === "delete") && !db.admin) {
        return { data: null, error: { message: "new row violates row-level security policy" } };
      }
      let result: Row[] = [];
      if (op === "insert" && payload) {
        if (db.rows.some((row) => row.slug === payload!.slug)) {
          return { data: null, error: { message: "duplicate key value violates unique constraint" } };
        }
        const row = {
          id: `row-${seq}`,
          created_at: now,
          updated_at: now,
          published_at: payload.status === "published" ? now : null,
          ...payload,
        };
        db.rows.push(row);
        result = [row];
      } else {
        const matched = (op === "select" ? visible() : db.rows).filter((row) =>
          filters.every(([key, value]) => row[key] === value),
        );
        if (op === "update" && payload) {
          for (const row of matched) {
            if (payload.status === "published" && row.status !== "published") row.published_at = now;
            Object.assign(row, payload, { updated_at: now });
          }
        }
        if (op === "delete") db.rows = db.rows.filter((row) => !matched.includes(row));
        result = matched;
      }
      if (mode === "single") return result[0] ? { data: result[0], error: null } : { data: null, error: { message: "no rows" } };
      if (mode === "maybe") return { data: result[0] ?? null, error: null };
      return { data: result, error: null };
    };

    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: (row: Row) => ((op = "insert"), (payload = row), builder),
      update: (row: Row) => ((op = "update"), (payload = row), builder),
      delete: () => ((op = "delete"), builder),
      eq: (key: string, value: unknown) => (filters.push([key, value]), builder),
      order: () => builder,
      single: () => ((mode = "single"), builder),
      maybeSingle: () => ((mode = "maybe"), builder),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  }

  db.client = {
    from: query,
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, _file: unknown, options?: { contentType?: string }) => {
          if (!db.admin) return { data: null, error: { message: "row-level security" } };
          db.uploads.push({ bucket, path, contentType: options?.contentType });
          return { data: { path }, error: null };
        },
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://storage.example/${bucket}/${path}` },
        }),
      }),
    },
  };
  return db;
}
