import { redirect } from "next/navigation";
import {
  canAccessDashboard,
  canAccessOwnerFinance,
  getCurrentUserWithRole,
} from "@/lib/auth/rbac";
import { createServiceClient } from "@/lib/supabase/server";
import StockWasteClient from "@/components/dashboard/StockWasteClient";

export const dynamic = "force-dynamic";

export default async function StockWastePage() {
  const session = await getCurrentUserWithRole();
  if (!session || !canAccessDashboard(session.role)) {
    redirect("/login?redirect=/dashboard/stock-waste");
  }

  const isOwner = canAccessOwnerFinance(session.role);
  const serviceClient = createServiceClient();

  const [{ data: homestay }, { data: items }] = await Promise.all([
    serviceClient.from("homestays").select("id").limit(1).maybeSingle(),
    serviceClient
      .from("food_menu")
      .select(
        "id, homestay_id, name_en, item_type, unit, current_stock, low_stock_limit, is_available"
      )
      .in("item_type", ["RETAIL", "OUTSOURCED"])
      .eq("is_available", true)
      .order("name_en", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-2xl font-bold text-stone-900">
          Stock &amp; Daily Waste Desk
        </h1>
        <p className="text-sm text-stone-600">
          Monitor retail stock levels and log daily outsourced waste / home use.
          {!isOwner && " (Purchase costs and margins are hidden for Manager view.)"}
        </p>
      </div>

      <StockWasteClient
        homestayId={homestay?.id ?? ""}
        items={items ?? []}
        isOwner={isOwner}
      />

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-stone-900">
          Retail &amp; Outsourced Stock Overview ({(items ?? []).length})
        </h2>
        <div className="mt-3 divide-y divide-stone-100">
          {(items ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500">
              No retail or outsourced items configured yet.
            </p>
          ) : (
            (items ?? []).map((item) => {
              const isLow =
                item.item_type === "RETAIL" &&
                item.current_stock <= item.low_stock_limit;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-stone-900">
                      {item.name_en}
                    </span>{" "}
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                      {item.item_type}
                    </span>
                  </div>
                  {item.item_type === "RETAIL" && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isLow
                          ? "bg-red-100 text-red-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      Stock: {item.current_stock} {item.unit.toLowerCase()}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
