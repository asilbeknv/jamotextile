/**
 * Sends one test SMS through Eskiz using the settings in .env, without the
 * website or database. Usage:
 *
 *   npm run sms:test -- +998901234567
 *   npm run sms:test -- +998901234567 "This is test from Eskiz"
 *
 * Without a text it sends OTP_SMS_TEXT with the code 123456.
 */
import { sendViaEskiz } from "../src/server/otp-delivery/eskiz";
import { normalizeUzPhone } from "../src/domain/phone";

const DEFAULT_TEXT = "JAMO Textile: tasdiqlash kodingiz {code}. Uni hech kimga bermang.";

async function main() {
  const [rawPhone, customText] = process.argv.slice(2);
  const phone = normalizeUzPhone(rawPhone ?? "");
  if (!phone) {
    console.error('Telefon raqamini kiriting: npm run sms:test -- +998901234567 ["matn"]');
    process.exit(1);
  }
  const email = process.env.ESKIZ_EMAIL;
  const password = process.env.ESKIZ_PASSWORD;
  if (!email || !password) {
    console.error(".env faylida ESKIZ_EMAIL va ESKIZ_PASSWORD to'ldirilmagan.");
    process.exit(1);
  }
  const text = customText ?? (process.env.OTP_SMS_TEXT || DEFAULT_TEXT).replace("{code}", "123456");
  const from = process.env.ESKIZ_FROM || "4546";

  console.log(`Eskiz: ${email} → ${phone}, jo'natuvchi ${from}\nMatn: ${text}\n`);
  const result = await sendViaEskiz(phone, text, { email, password, from, apiUrl: process.env.ESKIZ_API_URL || undefined });
  if (result.ok) {
    console.log("✅ Eskiz SMS'ni qabul qildi. Telefoningizni tekshiring (odatda bir necha soniya).");
  } else {
    console.log("❌ SMS yuborilmadi. Sababi yuqoridagi [eskiz] qatorida.");
    process.exit(1);
  }
}

void main();
