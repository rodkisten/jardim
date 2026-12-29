import assert from "node:assert/strict";
import test from "node:test";
import {
  diagnosticSqlState,
  neonSqlEndpoint,
  neonSqlRequest,
  safeSqlState,
} from "./neon-http.mjs";

const host = "ep-example-pooler.us-east-2.aws.neon.tech";
const connection = "postgresql://fixture:fixture@" + host + "/fixture";

test("uses regional API endpoint for direct and pooled PostgreSQL hosts", () => {
  assert.equal(
    neonSqlEndpoint(host),
    "https://api.us-east-2.aws.neon.tech/sql",
  );
  assert.equal(
    neonSqlEndpoint("ep-example.us-east-2.aws.neon.tech"),
    "https://api.us-east-2.aws.neon.tech/sql",
  );
  assert.throws(() => neonSqlEndpoint("example.com"));
});

test("single query uses the single query envelope without batch headers", async () => {
  const query = { query: "select 1", params: [] };
  await neonSqlRequest(connection, host, query, (url, init) => {
    assert.equal(url, "https://api.us-east-2.aws.neon.tech/sql");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers["Neon-Connection-String"], connection);
    assert.equal(init.headers["Neon-Batch-Isolation-Level"], undefined);
    assert.deepEqual(JSON.parse(init.body), query);
    return Promise.resolve(new Response("{}"));
  });
});

test("batch preserves transaction envelope and explicit isolation", async () => {
  const queries = [
    { query: "select set_config('jardim.owner_id',$1,true)", params: ["x"] },
    { query: "select 1", params: [] },
  ];
  await neonSqlRequest(connection, host, queries, (_url, init) => {
    assert.equal(init.headers["Neon-Batch-Isolation-Level"], "ReadCommitted");
    assert.equal(init.headers["Neon-Batch-Read-Only"], "false");
    assert.deepEqual(JSON.parse(init.body), { queries });
    return Promise.resolve(new Response("{}"));
  });
});

test("logs only valid SQLSTATE, never server messages or bodies", async () => {
  assert.equal(safeSqlState({ code: "28P01", message: connection }), "28P01");
  assert.equal(safeSqlState({ code: connection }), "unavailable");
  assert.equal(safeSqlState(null), "unavailable");
  assert.equal(
    await diagnosticSqlState(new Response(JSON.stringify({ code: "P7001" }))),
    "P7001",
  );
  assert.equal(
    await diagnosticSqlState(new Response("not json")),
    "unavailable",
  );
});
