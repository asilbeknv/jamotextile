/**
 * Eskiz.uz SMS (https://notify.eskiz.uz):
 *
 *   POST /api/auth/login            form: email, password        → { data: { token } }
 *   POST /api/message/sms/send      form: mobile_phone (998XXXXXXXXX, no "+"),
 *                                         message, from          Authorization: Bearer <token>
 *
 * The token lives about a month; it is cached in memory and fetched again
 * when Eskiz answers 401. The message text must match a template approved
 * by Eskiz moderation (see OTP_SMS_TEXT), or Eskiz rejects it.
 */
import type { DeliveryResult } from "./types";

const DEFAULT_API = "https://notify.eskiz.uz/api";
const TIMEOUT_MS = 10_000;

export type EskizConfig = {
  email: string;
  password: string;
  from: string;
  /** Override for testing against a local fake (ESKIZ_API_URL). */
  apiUrl?: string;
  fetchFn?: typeof fetch;
};

let cachedToken: string | null = null;

/** Test hook: forget the cached token. */
export function resetEskizToken() {
  cachedToken = null;
}

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return f;
}

async function login(cfg: EskizConfig): Promise<string> {
  const res = await (cfg.fetchFn ?? fetch)(`${cfg.apiUrl ?? DEFAULT_API}/auth/login`, {
    method: "POST",
    body: form({ email: cfg.email, password: cfg.password }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { token?: string }; message?: string };
  if (!res.ok || !body.data?.token) throw new Error(`login failed (${res.status}): ${body.message ?? "no token"}`);
  return body.data.token;
}

async function send(cfg: EskizConfig, token: string, phone: string, text: string) {
  return (cfg.fetchFn ?? fetch)(`${cfg.apiUrl ?? DEFAULT_API}/message/sms/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form({ mobile_phone: phone.replace(/^\+/, ""), message: text, from: cfg.from }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export async function sendViaEskiz(phone: string, text: string, cfg: EskizConfig): Promise<DeliveryResult> {
  try {
    cachedToken ??= await login(cfg);
    let res = await send(cfg, cachedToken, phone, text);
    if (res.status === 401) {
      cachedToken = await login(cfg); // token expired: log in once more and retry
      res = await send(cfg, cachedToken, phone, text);
    }
    if (res.ok) return { ok: true };
    const body = await res.text().catch(() => "");
    console.error(`[eskiz] send failed (${res.status}):`, body.slice(0, 300));
  } catch (e) {
    console.error("[eskiz] request failed:", e instanceof Error ? e.message : e);
  }
  return { ok: false, reason: "unavailable" };
}
