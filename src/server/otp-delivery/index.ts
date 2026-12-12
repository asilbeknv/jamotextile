import "server-only";
import type { DeliveryResult } from "./types";
import { sendViaTelegram } from "./telegram-gateway";

export type { DeliveryResult } from "./types";

/**
 * Where one-time login codes go, chosen by OTP_CHANNEL:
 *   "console"  — printed to the server log (development)
 *   "telegram" — Telegram Gateway, needs TELEGRAM_GATEWAY_TOKEN
 */
function channel(): "console" | "telegram" {
  return process.env.OTP_CHANNEL === "telegram" ? "telegram" : "console";
}

export async function deliverCode(phone: string, code: string, ttlSec: number): Promise<DeliveryResult> {
  if (channel() === "console") {
    console.info(`[otp → ${phone}] ${code}`);
    return { ok: true };
  }
  const token = process.env.TELEGRAM_GATEWAY_TOKEN;
  if (!token) {
    console.error("[otp] OTP_CHANNEL=telegram but TELEGRAM_GATEWAY_TOKEN is not set");
    return { ok: false, reason: "unavailable" };
  }
  return sendViaTelegram(phone, code, ttlSec, { token });
}

/** True when codes only go to the local console, so the UI may show them (never in production). */
export function showsCodeOnScreen(): boolean {
  return channel() === "console" && process.env.NODE_ENV !== "production";
}

export const DELIVERY_ERROR: Record<Exclude<DeliveryResult, { ok: true }>["reason"], string> = {
  not_on_telegram: "На этот номер не удалось отправить код: проверьте, что номер подключён к Telegram.",
  unavailable: "Не удалось отправить код. Попробуйте ещё раз через минуту.",
};
