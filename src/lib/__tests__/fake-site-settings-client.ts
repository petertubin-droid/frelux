/**
 * In-memory stand-in for the site_settings table, with the two RLS outcomes
 * that matter to the widget switches: an admin update returns the row, a
 * non-admin update matches nothing and returns no row.
 */
export interface FakeSiteSettings {
  row: { id: string; widget_settings: unknown } | null;
  isAdmin: boolean;
  /** Simulate a database that has not run the widget_settings migration. */
  columnMissing: boolean;
  /** Simulate an outage on reads. */
  readFails: boolean;
  updates: unknown[];
  reads: number;
}

const MISSING = {
  message: "Could not find the 'widget_settings' column of 'site_settings' in the schema cache",
  code: "PGRST204",
};

export function createFakeSiteSettings(
  init: Partial<FakeSiteSettings> = {},
): { db: FakeSiteSettings; client: { from: (t: string) => unknown } } {
  const db: FakeSiteSettings = {
    row: { id: "row-1", widget_settings: null },
    isAdmin: true,
    columnMissing: false,
    readFails: false,
    updates: [],
    reads: 0,
    ...init,
  };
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
        update(values: { widget_settings: unknown }) {
          return {
            eq(_col: string, id: string) {
              return {
                select() {
                  return {
                    async maybeSingle() {
                      if (db.columnMissing) return { data: null, error: MISSING };
                      if (!db.isAdmin || !db.row || db.row.id !== id)
                        return { data: null, error: null };
                      db.updates.push(values.widget_settings);
                      db.row = { ...db.row, widget_settings: values.widget_settings };
                      return { data: { widget_settings: values.widget_settings }, error: null };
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
