/**
 * In-memory stand-in for the site_settings table, with the two RLS outcomes
 * that matter to a site-wide switch: an admin update returns the row, a
 * non-admin update matches nothing and returns no row.
 *
 * `column` picks the jsonb column it serves (the widget switches by default,
 * `plan_studio_settings` for the Plan Studio settings), so both settings modules
 * are tested against the same behaviour instead of two drifting fakes.
 */
export interface FakeSiteSettings {
  row: ({ id: string } & Record<string, unknown>) | null;
  isAdmin: boolean;
  /** Simulate a database that has not run the widget_settings migration. */
  columnMissing: boolean;
  /** Simulate an outage on reads. */
  readFails: boolean;
  updates: unknown[];
  reads: number;
}

function missingColumnError(column: string) {
  return {
    message: `Could not find the '${column}' column of 'site_settings' in the schema cache`,
    code: "PGRST204",
  };
}

export function createFakeSiteSettings(
  init: Partial<FakeSiteSettings> = {},
  options: { column?: string } = {},
): { db: FakeSiteSettings; client: { from: (t: string) => unknown } } {
  const column = options.column ?? "widget_settings";
  const db: FakeSiteSettings = {
    row: { id: "row-1", widget_settings: null },
    isAdmin: true,
    columnMissing: false,
    readFails: false,
    updates: [],
    reads: 0,
    ...init,
  };
  const MISSING = missingColumnError(column);
  const client = {
    from(table: string) {
      if (table !== "site_settings") throw new Error(`unexpected table ${table}`);
      return {
        select() {
          return {
            limit() {
              return {
                async maybeSingle() {
                  db.reads += 1;
                  if (db.readFails) return { data: null, error: { message: "Failed to fetch" } };
                  if (db.columnMissing) return { data: null, error: MISSING };
                  return { data: db.row ? { ...db.row } : null, error: null };
                },
              };
            },
          };
        },
        update(values: Record<string, unknown>) {
          return {
            eq(_col: string, id: string) {
              return {
                select() {
                  return {
                    async maybeSingle() {
                      if (db.columnMissing) return { data: null, error: MISSING };
                      if (!db.isAdmin || !db.row || db.row.id !== id)
                        return { data: null, error: null };
                      db.updates.push(values[column]);
                      db.row = { ...db.row, [column]: values[column] };
                      return { data: { [column]: values[column] }, error: null };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };
  return { db, client };
}
