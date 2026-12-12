import type { CustomerRole, Industry } from "@prisma/client";

export const PLACEMENT_LABEL: Record<string, string> = {
  left: "Грудь слева",
  center: "Грудь по центру",
  back: "Спина",
  sleeve: "Рукав",
  front: "Фронт",
  side: "Бок",
};

export const INDUSTRY_LABEL: Record<Industry, string> = {
  HOSPITALITY: "Гостиницы и рестораны",
  RETAIL: "Ритейл",
  INDUSTRY: "Производство и логистика",
  SERVICE: "Сервис и медицина",
  OTHER: "Другое",
};

export const CUSTOMER_ROLE_LABEL: Record<CustomerRole, string> = {
  BUYER: "Закупщик",
  ACCOUNTANT: "Бухгалтер",
  HR: "HR",
  HEAD: "Руководитель",
};

export const SIZES = ["M", "L", "XL", "XXL", "3XL"] as const;
export type Size = (typeof SIZES)[number];

const LEGACY_SIZES = ["S", "M", "L", "XL", "XXL"];

export type SizeTable = { columns: string[]; rows: { label: string | null; values: Record<string, number> }[] };

/**
 * Size breakdown for display. Current orders store one flat row
 * ({ M, L, XL, XXL, "3XL" }); orders placed before that store men/women rows
 * with S–XXL. Returns null when the item has no size breakdown.
 */
export function sizeTable(sizes: unknown): SizeTable | null {
  if (!sizes || typeof sizes !== "object") return null;
  const s = sizes as Record<string, unknown>;
  if (s.men || s.women) {
    return {
      columns: LEGACY_SIZES,
      rows: [
        { label: "Муж.", values: (s.men ?? {}) as Record<string, number> },
        { label: "Жен.", values: (s.women ?? {}) as Record<string, number> },
      ],
    };
  }
  return { columns: [...SIZES], rows: [{ label: null, values: s as Record<string, number> }] };
}
