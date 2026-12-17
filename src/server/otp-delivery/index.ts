import "server-only";
import type { DeliveryResult } from "./types";
import { sendViaEskiz } from "./eskiz";
import { sendViaTelegram } from "./telegram-gateway";

export type { DeliveryResult } from "./types";

type Channel = "console" | "sms" | "telegram";

/**
 * Where one-time login codes go, chosen by OTP_CHANNEL:
 *   "console"  — printed to the server log (development, the default)
 *   "sms"      — Eskiz.uz SMS; needs ESKIZ_EMAIL and ESKIZ_PASSWORD
 *   "telegram" — Telegram Gateway; needs TELEGRAM_GATEWAY_TOKEN
 */
function channel(): Channel {
  const c = process.env.OTP_CHANNEL;
  return c === "sms" || c === "telegram" ? c : "console";
}

// Latin script: one SMS holds 160 characters (Cyrillic only 70), so it costs less.
const DEFAULT_SMS_TEXT = "JAMO Textile: tasdiqlash kodingiz {code}. Uni hech kimga bermang.";

/** SMS text with the code filled in. Must match the template approved by Eskiz. */
export function smsText(code: string): string {
  return (process.env.OTP_SMS_TEXT || DEFAULT_SMS_TEXT).replace("{code}", code);
}

export async function deliverCode(phone: string, code: string, ttlSec: number): Promise<DeliveryResult> {
  const ch = channel();
  // While testing a real provider locally, the code is also printed so it can be used even if the
  // provider only allows its fixed test text. Never in production.
  if (ch !== "console" && process.env.NODE_ENV !== "production") console.info(`[otp dev → ${phone}] ${code} (via ${ch})`);
  switch (ch) {
    case "console":
      console.info(`[otp → ${phone}] ${code}`);
      return { ok: true };
    case "sms": {
      const email = process.env.ESKIZ_EMAIL;
      const password = process.env.ESKIZ_PASSWORD;
      if (!email || !password) {
        console.error("[otp] OTP_CHANNEL=sms but ESKIZ_EMAIL / ESKIZ_PASSWORD are not set");
        return { ok: false, reason: "unavailable" };
      }
      return sendViaEskiz(phone, smsText(code), {
        email,
        password,
        from: process.env.ESKIZ_FROM || "4546",
        apiUrl: process.env.ESKIZ_API_URL || undefined,
      });
    }
    case "telegram": {
      const token = process.env.TELEGRAM_GATEWAY_TOKEN;
      if (!token) {
        console.error("[otp] OTP_CHANNEL=telegram but TELEGRAM_GATEWAY_TOKEN is not set");
        return { ok: false, reason: "unavailable" };
      }
      return sendViaTelegram(phone, code, ttlSec, { token });
    }
  }
}

/** True when codes only go to the local console, so the UI may show them (never in production). */
export function showsCodeOnScreen(): boolean {
  return channel() === "console" && process.env.NODE_ENV !== "production";
}

/** How the code reaches the user, for messages like "мы отправили код {via}". Console mode reads as SMS. */
export function deliveryWording(): { via: string; from: string } {
  return channel() === "telegram" ? { via: "в Telegram", from: "из Telegram" } : { via: "по SMS", from: "из SMS" };
}

export const DELIVERY_ERROR: Record<Exclude<DeliveryResult, { ok: true }>["reason"], string> = {
  not_on_telegram: "На этот номер не удалось отправить код: проверьте, что номер подключён к Telegram.",
  unavailable: "Не удалось отправить код. Попробуйте ещё раз через минуту.",
};
