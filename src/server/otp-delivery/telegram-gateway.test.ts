import { test } from "node:test";
import assert from "node:assert/strict";
import { sendViaTelegram } from "./telegram-gateway";

function fakeFetch(response: unknown, capture?: { url?: string; init?: RequestInit }) {
  return (async (url: string, init?: RequestInit) => {
    if (capture) Object.assign(capture, { url, init });
    if (response instanceof Error) throw response;
    return new Response(JSON.stringify(response), { headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch;
}

test("sends phone, code and ttl with the bearer token", async () => {
  const cap: { url?: string; init?: RequestInit } = {};
  const r = await sendViaTelegram("+998901234567", "123456", 300, {
    token: "tok",
    fetchFn: fakeFetch({ ok: true, result: { request_id: "r1" } }, cap),
  });
  assert.deepEqual(r, { ok: true });
  assert.equal(cap.url, "https://gatewayapi.telegram.org/sendVerificationMessage");
  assert.equal((cap.init?.headers as Record<string, string>).Authorization, "Bearer tok");
  assert.deepEqual(JSON.parse(String(cap.init?.body)), { phone_number: "+998901234567", code: "123456", ttl: 300 });
});

test("a number that can't receive Telegram codes is reported as such", async () => {
  const r = await sendViaTelegram("+998901234567", "123456", 300, {
    token: "tok",
    fetchFn: fakeFetch({ ok: false, error: "PHONE_NUMBER_INVALID" }),
  });
  assert.deepEqual(r, { ok: false, reason: "not_on_telegram" });
});

test("other API errors and network failures are 'unavailable'", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    const apiErr = await sendViaTelegram("+998901234567", "1", 300, { token: "t", fetchFn: fakeFetch({ ok: false, error: "ACCESS_TOKEN_INVALID" }) });
    assert.deepEqual(apiErr, { ok: false, reason: "unavailable" });
    const netErr = await sendViaTelegram("+998901234567", "1", 300, { token: "t", fetchFn: fakeFetch(new Error("ECONNRESET")) });
    assert.deepEqual(netErr, { ok: false, reason: "unavailable" });
  } finally {
    console.error = quiet;
  }
});
