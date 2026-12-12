/**
 * Telegram Gateway (https://core.telegram.org/gateway/api): delivers our own
 * verification code to the phone number's Telegram account, no bot needed.
 *
 *   POST https://gatewayapi.telegram.org/sendVerificationMessage
 *   Authorization: Bearer <TELEGRAM_GATEWAY_TOKEN>
 *   { phone_number: "+998901234567", code: "123456", ttl: 300 }
 *   → { ok: true, result: RequestStatus } | { ok: false, error: "..." }
 *
 * Each sent message is billed by Telegram, so callers rate-limit before this.
 */
import type { DeliveryResult } from "./types";

const API = "https://gatewayapi.telegram.org";
const TIMEOUT_MS = 10_000;

type GatewayResponse = { ok: true; result: { request_id: string } } | { ok: false; error: string };

/** Errors that mean the number can't receive codes in Telegram, as opposed to an outage or bad config. */
const RECIPIENT_ERROR = /PHONE_NUMBER|NOT_FOUND|NOT_REGISTERED|INVALID_PHONE/i;

export async function sendViaTelegram(
  phone: string,
  code: string,
  ttlSec: number,
  opts: { token: string; fetchFn?: typeof fetch } ,
): Promise<DeliveryResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  let body: GatewayResponse;
  try {
    const res = await fetchFn(`${API}/sendVerificationMessage`, {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone_number: phone, code, ttl: ttlSec }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = (await res.json()) as GatewayResponse;
  } catch (e) {
    console.error("[telegram-gateway] request failed:", e instanceof Error ? e.message : e);
    return { ok: false, reason: "unavailable" };
  }
  if (body.ok) return { ok: true };
  console.error("[telegram-gateway] error:", body.error);
  return { ok: false, reason: RECIPIENT_ERROR.test(body.error) ? "not_on_telegram" : "unavailable" };
}
