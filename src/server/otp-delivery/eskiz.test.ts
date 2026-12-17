import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetEskizToken, sendViaEskiz } from "./eskiz";

type Call = { url: string; auth?: string; fields: Record<string, string> };

/** Fake Eskiz: replies from a queue of [status, body] and records each request. */
function fakeEskiz(replies: [number, unknown][]) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    const fields: Record<string, string> = {};
    (init.body as FormData).forEach((v, k) => (fields[k] = String(v)));
    calls.push({ url, auth: (init.headers as Record<string, string> | undefined)?.Authorization, fields });
    const [status, body] = replies.shift() ?? [500, {}];
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, cfg: { email: "e@x.uz", password: "pw", from: "4546", fetchFn } };
}

const quiet = () => {
  const orig = console.error;
  console.error = () => {};
  return () => (console.error = orig);
};

beforeEach(() => resetEskizToken());

test("logs in, then sends to 998… without plus, with sender and text", async () => {
  const { calls, cfg } = fakeEskiz([
    [200, { data: { token: "T1" } }],
    [200, { id: "1", status: "waiting" }],
  ]);
  assert.deepEqual(await sendViaEskiz("+998901234567", "Код 123456", cfg), { ok: true });
  assert.equal(calls[0].url, "https://notify.eskiz.uz/api/auth/login");
  assert.deepEqual(calls[0].fields, { email: "e@x.uz", password: "pw" });
  assert.equal(calls[1].url, "https://notify.eskiz.uz/api/message/sms/send");
  assert.equal(calls[1].auth, "Bearer T1");
  assert.deepEqual(calls[1].fields, { mobile_phone: "998901234567", message: "Код 123456", from: "4546" });
});

test("reuses the token, and logs in again once when it expires", async () => {
  const { calls, cfg } = fakeEskiz([
    [200, { data: { token: "T1" } }],
    [200, {}],
    [401, { message: "Expired" }],
    [200, { data: { token: "T2" } }],
    [200, {}],
  ]);
  await sendViaEskiz("+998901234567", "a", cfg);
  assert.deepEqual(await sendViaEskiz("+998901234567", "b", cfg), { ok: true });
  assert.deepEqual(calls.map((c) => c.url.split("/api/")[1]), ["auth/login", "message/sms/send", "message/sms/send", "auth/login", "message/sms/send"]);
  assert.equal(calls[4].auth, "Bearer T2");
});

test("bad credentials, rejected messages and network errors are 'unavailable'", async () => {
  const restore = quiet();
  try {
    assert.deepEqual(await sendViaEskiz("+998901234567", "a", fakeEskiz([[401, { message: "Invalid credentials" }]]).cfg), {
      ok: false,
      reason: "unavailable",
    });
    resetEskizToken();
    assert.deepEqual(
      await sendViaEskiz("+998901234567", "a", fakeEskiz([[200, { data: { token: "T" } }], [400, { message: "template not approved" }]]).cfg),
      { ok: false, reason: "unavailable" },
    );
    resetEskizToken();
    const broken = { email: "e", password: "p", from: "4546", fetchFn: (async () => { throw new Error("ECONNRESET"); }) as unknown as typeof fetch };
    assert.deepEqual(await sendViaEskiz("+998901234567", "a", broken), { ok: false, reason: "unavailable" });
  } finally {
    restore();
  }
});
