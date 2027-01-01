import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asRole, bootDatabase } from "./pglite-harness.js";

let db: PGlite;
const identities = [
  { handle: "first_planner", sub: "a0000000-0000-4000-8000-000000000073" },
  { handle: "second_planner", sub: "a0000000-0000-4000-8000-000000000074" },
] as const;
beforeAll(async () => {
  db = await bootDatabase({ seed: false });
  for (const { handle, sub } of identities) {
    await db.query("insert into auth.users (id) values ($1)", [sub]);
    await db.query("insert into planner_accounts (owner,handle,mailbox) values ($1,$2,gen_random_uuid())", [
      sub,
      handle,
    ]);
  }
}, 120_000);
afterAll(async () => {
  await db?.close();
});

describe("personal calendar storage", () => {
  it("keeps each new calendar empty and readable only to its owner", async () => {
    for (const { handle, sub } of identities) {
      const rows = await asRole(db, { role: "authenticated", sub }, (q) =>
        q("select handle,revision,events from planner_accounts"),
      );
      expect(rows).toEqual([{ handle, revision: 0, events: [] }]);
    }
    await expect(asRole(db, { role: "anon" }, (q) => q("select handle from planner_accounts"))).rejects.toThrow(
      /permission denied/,
    );
  });
  it("keeps the internal identifier, direct writes and rate limits out of the client", async () => {
    const user = { role: "authenticated" as const, sub: identities[0].sub };
    for (const sql of [
      "select mailbox from planner_accounts",
      "update planner_accounts set revision=1",
      "select * from planner_limits",
      "select reserve_planner(repeat('0',32),'register')",
    ]) {
      await expect(asRole(db, user, (q) => q(sql))).rejects.toThrow(/permission denied/);
    }
  });
  it("the account service can save once at a matching revision", async () => {
    await asRole(db, { role: "service_role" }, async (q) => {
      const sql =
        "update planner_accounts set revision=1, events='[]' where owner=$1 and revision=0 returning handle,revision";
      expect(await q(sql, [identities[0].sub])).toEqual([{ handle: identities[0].handle, revision: 1 }]);
      expect(await q(sql, [identities[0].sub])).toEqual([]);
    });
  });
  it("performs rate reservations atomically per action and client", async () => {
    await asRole(db, { role: "service_role" }, async (q) => {
      for (let i = 0; i < 7; i++)
        expect(await q("select reserve_planner(repeat('a',32),'register') ok")).toEqual([{ ok: i < 6 }]);
      expect(await q("select reserve_planner(repeat('a',32),'login') ok")).toEqual([{ ok: true }]);
      expect(await q("select reserve_planner(repeat('b',32),'register') ok")).toEqual([{ ok: true }]);
    });
  });
});
