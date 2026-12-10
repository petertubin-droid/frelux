#!/usr/bin/env node
/**
 * Which functions does the migration chain use but never create?
 *
 * A migration chain that only replays on a database somebody has already
 * touched by hand is not a migration chain. The production database can carry a
 * function that no migration defines; a fresh preview database cannot, so the
 * replay stops at the first policy that calls it and everything after it never
 * runs. That is how a function can be "missing" while its own migration exists:
 * the migration that defines it aborts before reaching the definition.
 *
 * This audit reads every migration in filename order and reports:
 *   undefined - referenced by the chain, created by no migration at all
 *   forward   - referenced before the migration that creates it, unguarded
 *   guarded   - referenced before it exists, but behind to_regprocedure()
 *
 * Run with --json for the release gate.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DIR =
  process.argv.find((arg) => arg.startsWith("--dir="))?.slice(6) ??
  "supabase/migrations";

/** Functions Postgres itself provides, plus extension functions we call. */
const BUILTIN = new Set([
  "now", "gen_random_uuid", "uuid_generate_v4", "lower", "upper", "trim",
  "coalesce", "count", "min", "max", "sum", "avg", "jsonb_build_object",
  "jsonb_agg", "array_agg", "to_regprocedure", "to_regclass", "to_tsvector",
  "to_tsquery", "set_config", "current_setting", "auth_uid", "greatest",
  "least", "date_trunc", "extract", "row_number", "dense_rank", "rank",
  "string_agg", "unnest", "array_to_string", "cardinality", "length",
  "char_length", "regexp_replace", "split_part", "round", "floor", "ceil",
  "abs", "power", "sqrt", "random", "digest", "crypt", "gen_salt",
  "jsonb_set", "jsonb_each", "jsonb_array_elements", "jsonb_typeof",
  "json_build_object", "json_agg", "pg_advisory_xact_lock", "pg_sleep",
  "update_updated_at_column", "set_updated_at", "trigger_set_timestamp",
  // SQL-standard functions and the ones Postgres ships in extensions.
  "position", "role", "current_user", "session_user", "foldername", "uid",
  "jwt", "claims", "storage", "auth", "jsonb_populate_record",
]);

const files = readdirSync(DIR)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const definition = new Map(); // name -> first file that creates it
const tables = new Set(); // a table name followed by ( is a column list
const references = []; // { name, file, guarded }

const DEFINITION =
  /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)\s*\(/gi;
const EXECUTE = /execute\s+function\s+(?:public\.)?([a-z0-9_]+)/gi;
const ALTER = /alter\s+function\s+(?:public\.)?([a-z0-9_]+)/gi;
const DROP = /drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?([a-z0-9_]+)/gi;
/** Words that end in a bracket without being a call. */
const KEYWORD =
  /^(select|insert|update|delete|values|where|and|or|not|null|in|exists|case|when|then|else|end|array|row|cast|as|distinct|any|all|some|between|like|ilike|is|true|false|check|using|with|on|to|for|by|order|group|having|limit|offset|returning|conflict|do|set|from|into|join|left|right|inner|outer|full|cross|lateral|over|partition|filter|within|at|time|zone|interval|extract|now|if|elsif|elseif|loop|while|return|begin|declare|raise|execute|perform|language|security|definer|invoker|volatile|stable|immutable|strict|called|returns|trigger|setof|record|type|constraint|primary|foreign|references|unique|default|grant|revoke|policy|enable|disable|force|alter|create|drop|comment|index|view|function|procedure|schema|extension|column|add|rename|owner|to)$/i;

/** A reference inside one of these is conditional on the function existing. */
const GUARDED = /to_regprocedure\s*\(|to_regclass\s*\(|if\s+exists/i;

/**
 * The text inside every USING (...) and WITH CHECK (...) of a file, found by
 * matching parentheses so a nested call does not end the expression early.
 */
function policyExpressions(sql) {
  const out = [];
  const opener = /(?:using|with\s+check)\s*\(/gi;
  let match;
  while ((match = opener.exec(sql)) !== null) {
    let depth = 1;
    let index = opener.lastIndex;
    while (index < sql.length && depth > 0) {
      const char = sql[index];
      if (char === "(") depth += 1;
      else if (char === ")") depth -= 1;
      index += 1;
    }
    out.push(sql.slice(opener.lastIndex, index - 1));
  }
  return out;
}

for (const file of files) {
  const sql = readFileSync(join(DIR, file), "utf8");
  for (const match of sql.matchAll(DEFINITION)) {
    const name = match[1].toLowerCase();
    if (!definition.has(name)) definition.set(name, file);
  }

  // Comments are prose, and prose is full of words with brackets after them.
  const code = sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ")
    // String literals carry article prose, and dollar-quoted blocks carry
    // function bodies: neither is a schema-level reference.
    .replace(/\$([a-z_]*)\$[\s\S]*?\$\1\$/gi, " '' ")
    .replace(/'(?:[^']|'')*'/g, " '' ");
  const guardedFile = GUARDED.test(code);
  for (const pattern of [EXECUTE, ALTER, DROP]) {
    for (const match of code.matchAll(pattern)) {
      references.push({ name: match[1].toLowerCase(), file, guarded: guardedFile });
    }
  }
  // A policy or check expression calling a project function by its schema name.
  for (const match of code.matchAll(
    /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z0-9_]+)/gi,
  )) {
    tables.add(match[1].toLowerCase());
  }
  for (const match of code.matchAll(
    /\b(?:into|from|join|update|table|on)\s+(?:public\.)?([a-z0-9_]+)\s*\(/gi,
  )) {
    tables.add(match[1].toLowerCase());
  }
  for (const match of code.matchAll(/\bpublic\.([a-z0-9_]+)\s*\(/gi)) {
    const name = match[1].toLowerCase();
    if (definition.has(name) || BUILTIN.has(name) || tables.has(name)) continue;
    references.push({ name, file, guarded: guardedFile });
  }
  // A policy or check expression calling a project helper without a schema
  // prefix. These are the references that make a replay stop, so they are
  // matched by walking the parentheses rather than by guessing with a regex.
  for (const expression of policyExpressions(code)) {
    for (const call of expression.matchAll(/\b([a-z_][a-z0-9_]*)\s*\(/gi)) {
      const name = call[1].toLowerCase();
      if (BUILTIN.has(name) || KEYWORD.test(name) || tables.has(name)) continue;
      references.push({ name, file, guarded: guardedFile });
    }
  }
}

const undefinedRefs = new Map();
const forwardRefs = new Map();
const guardedRefs = new Map();

for (const ref of references) {
  if (BUILTIN.has(ref.name)) continue;
  const created = definition.get(ref.name);
  if (!created) {
    const key = `${ref.name} (${ref.file})`;
    if (!undefinedRefs.has(key)) undefinedRefs.set(key, []);
    undefinedRefs.get(key).push(ref.file);
    continue;
  }
  if (created > ref.file) {
    const key = `${ref.name} (used in ${ref.file}, created in ${created})`;
    const bucket = ref.guarded ? guardedRefs : forwardRefs;
    if (!bucket.has(key)) bucket.set(key, true);
  }
}

const report = {
  migrations: files.length,
  functionsCreated: definition.size,
  undefined: [...undefinedRefs.keys()].sort(),
  forward: [...forwardRefs.keys()].sort(),
  guarded: [...guardedRefs.keys()].sort(),
};

if (process.argv.includes("--json")) {
  process.stdout.write(JSON.stringify(report, null, 2));
} else {
  console.log(`migrations: ${report.migrations}`);
  console.log(`functions created by the chain: ${report.functionsCreated}`);
  console.log(`\nundefined (no migration creates them): ${report.undefined.length}`);
  for (const name of report.undefined) console.log(`  ${name}`);
  console.log(`\nforward, unguarded: ${report.forward.length}`);
  for (const name of report.forward) console.log(`  ${name}`);
  console.log(`\nforward, guarded: ${report.guarded.length}`);
  for (const name of report.guarded.slice(0, 8)) console.log(`  ${name}`);
}
