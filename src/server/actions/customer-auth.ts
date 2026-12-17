"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { normalizeUzPhone } from "@/domain/phone";
import { issueOtp, OTP_TTL_SEC, verifyOtp } from "@/server/auth/otp";
import { rateLimit } from "@/server/auth/rate-limit";
import { endSession, startSession } from "@/server/auth/session";
import { DELIVERY_ERROR, deliverCode, deliveryWording, showsCodeOnScreen } from "@/server/otp-delivery";

export type LoginState = {
  step: "phone" | "code";
  phone?: string;
  error?: string;
  info?: string;
  devCode?: string; // shown only when codes go to the local console (development)
};

const tooMany = (sec: number) => `Слишком много запросов. Повторите через ${Math.ceil(sec / 60)} мин.`;

/** Codes cost money (SMS), so they are limited per phone and per client IP. */
async function sendCode(phone: string): Promise<Pick<LoginState, "error" | "devCode">> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const byIp = rateLimit(`otp-ip:${ip}`, 10, 60 * 60 * 1000);
  if (!byIp.ok) return { error: tooMany(byIp.retryAfterSec) };
  const rl = rateLimit(`otp:${phone}`, 5, 15 * 60 * 1000);
  if (!rl.ok) return { error: tooMany(rl.retryAfterSec) };
  const code = await issueOtp(phone);
  const sent = await deliverCode(phone, code, OTP_TTL_SEC);
  if (!sent.ok) return { error: DELIVERY_ERROR[sent.reason] };
  return showsCodeOnScreen() ? { devCode: code } : {};
}

async function requestLoginCode(_: LoginState, form: FormData): Promise<LoginState> {
  const phone = normalizeUzPhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "Введите номер в формате +998 90 123-45-67" };

  const user = await db.customerUser.findUnique({ where: { phone }, select: { isActive: true } });
  // Same answer whether or not the number exists, so the form can't be used to probe customers.
  const sent = user?.isActive ? await sendCode(phone) : {};
  if (sent.error) return { step: "phone", error: sent.error };
  return {
    step: "code",
    phone,
    devCode: sent.devCode,
    info: `Если номер зарегистрирован, мы отправили код ${deliveryWording().via}.`,
  };
}

export async function verifyLoginCode(state: LoginState, form: FormData): Promise<LoginState> {
  const phone = normalizeUzPhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!phone) return { step: "phone", error: "Введите номер телефона" };
  if (code.length !== 6) return { ...state, step: "code", phone, error: "Код состоит из 6 цифр" };

  const rl = rateLimit(`otp-verify:${phone}`, 10, 15 * 60 * 1000);
  if (!rl.ok) return { ...state, step: "code", phone, error: "Слишком много попыток. Запросите новый код позже." };

  const result = await verifyOtp(phone, code);
  if (result !== "ok") {
    const error = {
      invalid: "Неверный код",
      expired: "Код истёк. Запросите новый.",
      too_many_attempts: "Слишком много попыток. Запросите новый код.",
    }[result];
    return { ...state, step: "code", phone, error };
  }

  const user = await db.customerUser.findUnique({ where: { phone }, include: { company: true } });
  if (!user?.isActive || user.company.status === "BLOCKED") {
    return { step: "phone", error: "Доступ закрыт. Свяжитесь с менеджером JAMO." };
  }
  await db.customerUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startSession("customer", { sub: user.id, name: user.name, companyId: user.companyId, role: user.role });

  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/portal") ? next : "/portal");
}

/** Single entry point for the two-step login form: `intent` picks the step. */
export async function customerLogin(state: LoginState, form: FormData): Promise<LoginState> {
  return form.get("intent") === "verify" ? verifyLoginCode(state, form) : requestLoginCode(state, form);
}

// ───────────── Registration ─────────────
//
// Two steps on one action: "send" validates the form and sends a code;
// "verify" re-validates the same fields (sent back as hidden inputs), checks
// the code and only then creates the company and its first user. Nothing is
// written to the database for a phone number that was never confirmed.

const RegisterSchema = z.object({
  company: z.string().trim().max(120, "Название — до 120 символов"),
  name: z.string().trim().min(2, "Введите ваше имя").max(80, "Имя — до 80 символов"),
  phone: z.string().transform((v, ctx) => {
    const p = normalizeUzPhone(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Введите номер в формате +998 90 123-45-67" });
    return p ?? "";
  }),
});

const REGISTER_FIELDS = ["company", "name", "phone"] as const;

export type RegisterState = LoginState & { fields?: Record<string, string> };

export async function registerCompany(state: RegisterState, form: FormData): Promise<RegisterState> {
  const raw = Object.fromEntries(REGISTER_FIELDS.map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = RegisterSchema.safeParse(raw);
  if (!parsed.success) return { step: "phone", fields: raw, error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  const fields = { company: d.company, name: d.name, phone: d.phone };

  const taken = await db.customerUser.findUnique({ where: { phone: d.phone }, select: { id: true } });
  if (taken) return { step: "phone", fields: raw, error: "Этот номер уже зарегистрирован. Войдите в кабинет." };

  if (form.get("intent") !== "verify") {
    const sent = await sendCode(d.phone);
    if (sent.error) return { step: "phone", fields: raw, error: sent.error };
    return { step: "code", phone: d.phone, fields, devCode: sent.devCode, info: `Мы отправили код ${deliveryWording().via}. Введите его, чтобы завершить регистрацию.` };
  }

  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { ...state, step: "code", phone: d.phone, fields, error: "Код состоит из 6 цифр" };
  const rl = rateLimit(`otp-verify:${d.phone}`, 10, 15 * 60 * 1000);
  if (!rl.ok) return { ...state, step: "code", phone: d.phone, fields, error: "Слишком много попыток. Запросите новый код позже." };

  const result = await verifyOtp(d.phone, code);
  if (result !== "ok") {
    const error = {
      invalid: "Неверный код",
      expired: "Код истёк. Запросите новый.",
      too_many_attempts: "Слишком много попыток. Запросите новый код.",
    }[result];
    return { ...state, step: "code", phone: d.phone, fields, error };
  }

  // Company name is optional: an individual or small team is listed under the contact's name.
  const company = await db.company.create({
    data: { name: d.company || d.name, users: { create: { name: d.name, phone: d.phone, role: "HEAD" } } },
    include: { users: true },
  });
  const user = company.users[0];
  await startSession("customer", { sub: user.id, name: user.name, companyId: company.id, role: user.role });
  redirect("/portal");
}

export async function customerLogout() {
  await endSession("customer");
  redirect("/login");
}
