import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { balance, parseRows, cents } from "./ledger.js";
assert.equal(cents("1.234,56 €"), 123456);
assert.equal(
  parseRows([
    ["Fecha", "Concepto", "IN", "OUT"],
    [46038, "test", "", "12,50"],
  ])[0].amount,
  -1250,
);
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role;
create schema auth;create table auth.users(id uuid,email text,email_confirmed_at timestamptz,primary key(id));
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
insert into auth.users select gen_random_uuid(),s,now() from unnest(array['admin','eco','member']) s;`);
await db.exec(await readFile("supabase/schema.sql", "utf8"));
await db.exec(
  `insert into club.members(name,email,admin,teams) select email,email,email='admin',case when email='member' then '{}' else '{Economia}' end::text[] from auth.users;`,
);
await db.exec(await readFile("supabase/group.sql", "utf8"));
const as = async (n) =>
  db.query(
    "select set_config('test.uid',id::text,false) from auth.users where email=$1",
    [n],
  );
const rpc = async (action = "read", p = {}) =>
  (
    await db.query("select public.vaquetes($1,$2) as data", [
      action,
      JSON.stringify(p),
    ])
  ).rows[0].data;
await db.exec("set role authenticated");
await assert.rejects(db.query("select * from club.entries"));
await db.exec("reset role");
await as("admin");
let [admin, eco, member] = (await rpc()).users.map((u) => u.id);
const base = { date: "2026-03-01", title: "Prova", amount: 5000 };
await rpc("add", { ...base, kind: "adjust", amount: -5000, person: member });
await rpc("add", { ...base, kind: "expense" });
const id = (await rpc()).entries.find((e) => e.kind === "expense").id;
await assert.rejects(rpc("review", { id, status: "ok" }));
await as("member");
await assert.rejects(rpc("review", { id, status: "ok" }));
await assert.rejects(rpc("member", { id: member, admin: true }));
await assert.rejects(rpc("add", { ...base, kind: "adjust", person: member }));
assert.equal((await rpc()).entries.length, 1);
await as("eco");
await rpc("review", { id, status: "ok" });
await assert.rejects(rpc("review", { id, status: "ok" }));
const transfer = {
  ...base,
  kind: "bizum",
  person: member,
  dest: admin,
  amount: 3000,
};
await rpc("add", transfer);
await assert.rejects(rpc("add", transfer));
let entries = (await rpc()).entries;
assert.equal(balance(entries, member), -2000);
assert.equal(balance(entries, admin), 2000);
await rpc("import", { rows: [{ ...base, amount: 2000 }] });
const link = {
  id: (await rpc()).entries.find((e) => e.kind === "bank").id,
  person: member,
};
await rpc("link", link);
await assert.rejects(rpc("link", link));
await as("member");
assert.equal(balance((await rpc()).entries, member), 0);

const item = {
  title: "Caixa",
  code: "A1",
  type: "Instrument",
  status: "Disponible",
  place: "Local",
};
const team = { team: "Material", ids: [member] };
await assert.rejects(rpc("asset", item));
await assert.rejects(rpc("team", team));
await as("admin");
await rpc("team", team);
await rpc("team", { team: "Festes", ids: [], create: true });
await as("member");
assert((await rpc()).teams.includes("Festes"));
await rpc("asset", item);
await assert.rejects(rpc("asset", item));
const first = (await rpc()).assets[0];
await assert.rejects(rpc("asset", { ...first, status: "En préstec" }));
await rpc("asset", { ...first, status: "En préstec", holder: eco });
await assert.rejects(rpc("asset", first));
assert.equal((await rpc()).assets[0].history.length, 2);
await as("admin");
await rpc("team", { ...team, ids: [] });
await as("member");
await assert.rejects(rpc("asset", { ...item, code: "A2" }));
await db.close();
console.log("Ledger and SQL OK");
