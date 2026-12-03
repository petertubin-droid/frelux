import { readFileSync } from "node:fs";
const env = {};
for (const f of [".env", ".env.local", ".env.audit"]) {
  try {
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(line);
      if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  } catch {}
}
const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
console.log("url set:", !!url, "key set:", !!key);
if (!url || !key) process.exit(0);
for (const table of ["price_index_listings", "price_index_cities", "estimation_prices"]) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=3`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  const body = await res.text();
  console.log(table, res.status, body.slice(0, 220));
}
