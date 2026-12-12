import type { Metadata } from "next";
import { requireCustomer } from "@/server/auth/guards";
import { getCatalog } from "@/server/services/catalog";
import { getCompanyProfile } from "@/server/services/clients";
import { PageHeader } from "@/components/ui/page-header";
import { NewOrderForm } from "./new-order-form";

export const metadata: Metadata = { title: "Новый заказ" };

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const user = await requireCustomer();
  const [{ product }, catalog, company] = await Promise.all([searchParams, getCatalog(), getCompanyProfile(user.company.id)]);
  return (
    <>
      <PageHeader title="Новый заказ" subtitle="Выберите изделия, цвет и количество. Менеджер свяжется с вами и пришлёт КП." />
      <NewOrderForm
        products={catalog.products.map((p) => ({ slug: p.slug, name: p.name, minQty: p.minQty, sized: p.sized, colors: p.colors }))}
        colors={catalog.colors}
        defaultAddress={company.addresses[0]?.address ?? ""}
        initialProduct={product}
      />
    </>
  );
}
