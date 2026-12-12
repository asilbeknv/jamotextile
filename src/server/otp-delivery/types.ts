export type DeliveryResult = { ok: true } | { ok: false; reason: "not_on_telegram" | "unavailable" };
