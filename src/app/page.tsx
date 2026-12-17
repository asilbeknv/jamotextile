import Link from "next/link";
import type { Metadata } from "next";
import { cn } from "@/lib/cn";
import { formatSum } from "@/lib/format";
import { getCatalog } from "@/server/services/catalog";
import { readSession } from "@/server/auth/session";
import { GarmentArt } from "@/components/landing/garment-art";

export const metadata: Metadata = {
  title: { absolute: "JAMO Textile — корпоративная одежда с вашим логотипом" },
};

// Shown on the page, priced from the live catalog.
const PRODUCT_GROUPS = [
  {
    title: "Футболки",
    text: "Хлопок 180 г/м², логотип на груди, спине или рукаве. Подходит для персонала, акций и мероприятий.",
    slugs: ["tee"],
    art: { shape: "tee", color: "#2b4a9e" },
  },
  {
    title: "Худи и свитшоты",
    text: "Тёплый футер для зимней формы и корпоративных подарков. Вышивка или печать — на ваш выбор.",
    slugs: ["hoodie", "sweat"],
    art: { shape: "hoodie", color: "#1c7a52" },
  },
  {
    title: "Спецодежда и жилеты",
    text: "Куртки и жилеты со светоотражающими полосами для производства, склада и логистики.",
    slugs: ["work", "vest"],
    art: { shape: "work", color: "#e5671b" },
  },
  {
    title: "Кепки",
    text: "Хлопковый твил, вышивка спереди или сбоку. Небольшой тираж — от 50 штук.",
    slugs: ["cap"],
    art: { shape: "cap", color: "#b3262e" },
  },
] as const;

const STEPS = [
  { n: "01", title: "Регистрация", text: "Укажите имя и телефон. Вход — по одноразовому коду, без паролей." },
  { n: "02", title: "Заявка и КП", text: "Выберите изделия, цвет и тираж. Менеджер проверит макет и пришлёт предложение." },
  { n: "03", title: "Производство", text: "После оплаты заказ уходит в цех. Каждый этап — до доставки — виден в кабинете." },
];

async function loadCatalog() {
  try {
    const { products, tiers } = await getCatalog();
    const prices = PRODUCT_GROUPS.map((g) => {
      const list = products.filter((p) => (g.slugs as readonly string[]).includes(p.slug));
      if (!list.length) return null;
      return {
        price: Math.min(...list.map((p) => p.basePrice)),
        minQty: Math.min(...list.map((p) => p.minQty)),
        lead: Math.min(...list.map((p) => p.leadDays)),
      };
    });
    return { prices, tiers };
  } catch {
    return { prices: PRODUCT_GROUPS.map(() => null), tiers: [] }; // landing still renders without the database
  }
}

export default async function Landing() {
  const [{ prices, tiers }, customer] = await Promise.all([loadCatalog(), readSession("customer").catch(() => null)]);
  const discounts = tiers.map((t) => `−${t.pct}% от ${t.minQty} шт`).join(", ");

  return (
    <div className="min-h-dvh bg-surface text-ink">
      {/* Navbar + hero */}
      <section className="rounded-b-[28px] bg-accent-soft">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tracking-wide">JAMO</span>
            <span className="hidden text-[11px] uppercase tracking-[0.12em] text-muted sm:inline">Textile</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#products" className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink md:inline">
              Продукция
            </a>
            <a href="#how" className="hidden rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink md:inline">
              Как это работает
            </a>
            {customer ? (
              <PillLink href="/portal">Мой кабинет</PillLink>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-3 py-1.5 text-sm font-medium hover:text-accent">
                  Войти
                </Link>
                <PillLink href="/register">Регистрация</PillLink>
              </>
            )}
          </nav>
        </header>

        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-16 pt-6 sm:px-8 md:grid-cols-[1.25fr_1fr] md:pb-24 md:pt-12">
          <div>
            <h1 className="font-sans text-4xl font-light leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Корпоративная одежда с вашим логотипом
            </h1>
            <p className="mt-5 max-w-md text-base text-muted">
              Футболки, худи, кепки и спецодежда для команды. Заказ, оплата и контроль пошива — в одном кабинете.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PillLink href={customer ? "/portal/orders/new" : "/register"} size="lg">
                {customer ? "Новый заказ" : "Зарегистрировать компанию"}
              </PillLink>
              {!customer && (
                <Link href="/login" className="px-2 text-sm font-medium text-muted hover:text-ink">
                  У меня уже есть кабинет →
                </Link>
              )}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[240px] md:max-w-[380px]">
            <div className="absolute inset-6 rounded-full border-2 border-dashed border-thread/60" aria-hidden />
            <GarmentArt shape="tee" color="#2b4a9e" className="relative w-full" />
          </div>
        </div>
      </section>

      {/* Products */}
      <section id="products" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-20 sm:px-8 md:py-28">
        <div className="mx-auto max-w-xl text-center">
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Продукция</p>
          <h2 className="mt-3 font-sans text-3xl font-light leading-tight sm:text-4xl">
            Мы шьём форму — вы занимаетесь своим делом
          </h2>
          <p className="mt-4 text-sm text-muted">Собственные цеха в Ташкенте и Чирчике</p>
        </div>

        <ul className="mt-14 flex flex-col gap-6">
          {PRODUCT_GROUPS.map((g, i) => {
            const p = prices[i];
            return (
              <li
                key={g.title}
                className={cn(
                  "grid items-center gap-6 rounded-3xl bg-accent-soft p-6 sm:grid-cols-[180px_1fr] sm:p-8 md:w-[72%]",
                  i % 2 === 1 && "md:ml-auto",
                )}
              >
                <GarmentArt shape={g.art.shape} color={g.art.color} className="mx-auto w-36 sm:w-full" />
                <div>
                  <h3 className="text-2xl font-light">{g.title}</h3>
                  <p className="mt-2 max-w-md text-sm text-muted">{g.text}</p>
                  {p && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Chip>от {formatSum(p.price)}</Chip>
                      <Chip>от {p.minQty} шт</Chip>
                      <Chip>от {p.lead} дней</Chip>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-6 border-y border-line">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8 md:py-24">
          <div className="grid gap-6 md:grid-cols-2 md:items-end">
            <h2 className="font-sans text-3xl font-light leading-tight sm:text-4xl">Три шага до готовой формы</h2>
            <p className="max-w-md text-sm text-muted md:justify-self-end">
              Без звонков и переписки в мессенджерах: все заявки, документы и статусы заказа — в личном кабинете компании.
            </p>
          </div>
          <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-0">
            {STEPS.map((s, i) => (
              <li key={s.n} className={cn("md:px-8", i > 0 && "md:border-l md:border-line", i === 0 && "md:pl-0")}>
                <span className="font-mono text-sm text-thread">{s.n}</span>
                <h3 className="mt-3 text-lg font-normal">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Split cards */}
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-20 sm:px-8 md:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col justify-center rounded-3xl bg-ink p-8 text-bg sm:p-10">
          <h2 className="font-sans text-2xl font-light sm:text-3xl">Форма для любой команды</h2>
          <p className="mt-4 max-w-md text-sm opacity-75">
            Гостиницы и рестораны, ритейл, производство и логистика, клиники и сервис.
            {discounts && ` Скидка растёт с тиражом: ${discounts}.`}
          </p>
          <div className="mt-8">
            <Link
              href={customer ? "/portal/orders/new" : "/register"}
              className="inline-flex rounded-full bg-bg px-5 py-2.5 text-sm font-semibold text-ink hover:opacity-90"
            >
              {customer ? "Оформить заказ" : "Начать"}
            </Link>
          </div>
        </div>
        <div className="flex items-end justify-center gap-2 rounded-3xl bg-accent-soft p-8 sm:p-10" aria-hidden>
          <GarmentArt shape="cap" color="#1f2f5a" className="w-1/3" />
          <GarmentArt shape="hoodie" color="#9aa0a8" className="w-1/3" />
          <GarmentArt shape="tee" color="#1c7a52" className="w-1/3" />
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-4xl px-4 pb-24 pt-8 text-center sm:px-8">
        <p className="font-sans text-2xl font-light leading-snug sm:text-4xl">
          Одна заявка — и вся команда в единой форме. Начните с регистрации компании.
        </p>
        <div className="mt-8">
          <PillLink href={customer ? "/portal" : "/register"} size="lg">
            {customer ? "Перейти в кабинет" : "Зарегистрировать компанию"}
          </PillLink>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-ink text-bg">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-display text-lg font-bold tracking-wide">JAMO</span>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/login" className="opacity-75 hover:opacity-100">
                Войти
              </Link>
              <Link href="/register" className="rounded-full bg-bg px-4 py-1.5 font-semibold text-ink hover:opacity-90">
                Регистрация
              </Link>
            </nav>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs opacity-60">
            <span>Корпоративная одежда с вашим логотипом</span>
            <span>© {new Date().getFullYear()} JAMO Textile</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function PillLink({ href, children, size = "sm" }: { href: string; children: React.ReactNode; size?: "sm" | "lg" }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center rounded-full bg-ink font-semibold text-bg transition-opacity hover:opacity-90",
        size === "sm" ? "px-4 py-2 text-sm" : "px-6 py-3 text-sm sm:text-base",
      )}
    >
      {children}
    </Link>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-ink/10 bg-surface px-3 py-1 text-xs text-muted">{children}</span>;
}
