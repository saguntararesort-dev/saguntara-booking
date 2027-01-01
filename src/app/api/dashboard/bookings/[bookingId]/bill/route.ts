import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import {
  calculatePosFolioBalance,
  calculateSplitPaymentGrossUp,
  serializeCleanInvoice,
} from "@/services/pos";
import { calculateRoomPricing } from "@/services/pricing";
import { createRazorpayAdvanceOrder } from "@/services/razorpay";
import { writeAuditLog } from "@/services/audit";
import { verifyDeletePin } from "@/services/pin";

const billItemSchema = z.object({
  orderId: z.string().uuid().optional(),
  menuItemId: z.string().uuid().nullable().optional(),
  itemName: z.string().trim().min(1).max(160),
  quantity: z.number().int().min(1).max(100),
  unitPricePaise: z.number().int().min(0).max(10000000),
  weightKg: z.number().positive().max(500).nullable().optional(),
  isCookingService: z.boolean().optional(),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

function deterministicOrderUuid(parts: string[]): string {
  const hex = crypto
    .createHash("sha256")
    .update(parts.join("|"))
    .digest("hex")
    .slice(0, 32);
  // Format as valid UUID v4-compatible string (version nibble 4, variant nibble 8)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const pinDeleteSchema = z.object({
  pin: z.string().trim().min(1).max(20),
  reason: z.string().trim().min(3).max(300),
});

const saveDraftSchema = z.object({
  items: z.array(billItemSchema).max(200),
  extraChargesPaise: z.number().int().min(0).max(10000000).default(0),
  discountPaise: z.number().int().min(0).max(10000000).default(0),
  templateId: z.enum(["COASTAL_CLASSIC", "MINIMAL_MODERN", "WARM_KONKAN"]).optional(),
  idempotencyKey: z.string().trim().max(120).optional(),
});

const finalizeActionSchema = saveDraftSchema.extend({
  action: z.enum(["FINALIZE_CASH", "CREATE_RAZORPAY_ORDER"]),
  cashPartPaise: z.number().int().min(0).max(10000000).default(0),
});

const patchBillActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("EXTEND_STAY"),
    checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    action: z.literal("UNLOCK_BILL"),
    reason: z.string().trim().min(5).max(300),
  }),
  z.object({
    action: z.literal("TOGGLE_ROOM_MODE"),
    mode: z.enum(["AC", "NON_AC"]),
  }),
  z.object({
    action: z.literal("SAVE_INVOICE_TEMPLATE"),
    templateId: z.enum(["COASTAL_CLASSIC", "MINIMAL_MODERN", "WARM_KONKAN"]),
  }),
]);

async function syncBookingDraftItems(
  serviceClient: ReturnType<typeof createServiceClient>,
  bookingId: string,
  items: z.infer<typeof billItemSchema>[],
  extraChargesPaise: number,
  discountPaise: number,
  billStatus: "DRAFT" | "FINALIZED"
) {
  const { data: booking } = await serviceClient
    .from("bookings")
    .select(
      "id, booking_code, customer_id, guest_name, check_in_date, check_out_date, room_total_paise, advance_paid_paise, status, rooms(room_number, name)"
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return null;

  const menuIds = items
    .map((i) => i.menuItemId)
    .filter((id): id is string => Boolean(id));
  const categoryMap = new Map<string, "FISH" | "CHICKEN" | "VEG" | "MALVANI_NASHTA">();

  if (menuIds.length > 0) {
    const { data: menuCats } = await serviceClient
      .from("food_menu")
      .select("id, category")
      .in("id", menuIds);
    for (const m of menuCats ?? []) {
      categoryMap.set(m.id, m.category);
    }
  }

  // Deduplicate incoming items deterministically by (orderDate, menuItemId|itemName, unitPricePaise, weightKg)
  const dedupedMap = new Map<string, z.infer<typeof billItemSchema> & { resolvedId: string; resolvedDate: string }>();
  for (const item of items) {
    const resolvedDate = item.orderDate ?? booking.check_in_date;
    const key = [
      bookingId,
      resolvedDate,
      item.menuItemId ?? item.itemName.trim().toLowerCase(),
      String(item.unitPricePaise),
      String(item.weightKg ?? ""),
      item.isCookingService ? "COOK" : "ITEM",
    ].join("|");
    const existing = dedupedMap.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      const resolvedId =
        item.orderId ??
        deterministicOrderUuid([
          bookingId,
          resolvedDate,
          item.menuItemId ?? item.itemName.trim().toLowerCase(),
          String(item.unitPricePaise),
          String(item.weightKg ?? ""),
          item.isCookingService ? "COOK" : "ITEM",
        ]);
      dedupedMap.set(key, {
        ...item,
        resolvedId,
        resolvedDate,
      });
    }
  }
  const dedupedItems = Array.from(dedupedMap.values());

  const calc = calculatePosFolioBalance({
    roomTotalPaise: booking.room_total_paise,
    items: dedupedItems,
    extraChargesPaise,
    discountPaise,
    advancePaidPaise: booking.advance_paid_paise,
  });

  const nowIso = new Date().toISOString();
  const nowStamp = nowIso;

  // Atomic UPSERT by deterministic id (prevents race-condition duplicates on concurrent saves/syncs)
  if (dedupedItems.length > 0) {
    await serviceClient.from("food_orders").upsert(
      dedupedItems.map((item) => {
        const lineTotalPaise =
          item.isCookingService && item.weightKg && item.weightKg > 0
            ? Math.round(item.weightKg * item.unitPricePaise)
            : item.quantity * item.unitPricePaise;
        return {
          id: item.resolvedId,
          booking_id: bookingId,
          ...(booking.customer_id ? { customer_id: booking.customer_id } : {}),
          menu_item_id: item.menuItemId ?? null,
          item_name_snapshot: item.itemName,
          category: (item.menuItemId && categoryMap.get(item.menuItemId)) || "VEG",
          quantity: item.quantity,
          unit_price_paise: item.unitPricePaise,
          total_price_paise: lineTotalPaise,
          weight_kg: item.weightKg ?? null,
          is_cooking_service: Boolean(item.isCookingService),
          meal_slot: "LUNCH",
          scheduled_for: nowIso,
          order_date: item.resolvedDate,
          is_custom_request: !item.menuItemId,
          status: billStatus === "FINALIZED" ? "SERVED" : "PENDING",
        };
      }),
      { onConflict: "id" }
    );

    // Remove only rows that are no longer part of the current draft
    const keptIds = dedupedItems.map((d) => d.resolvedId);
    await serviceClient
      .from("food_orders")
      .delete()
      .eq("booking_id", bookingId)
      .not("id", "in", `(${keptIds.join(",")})`);
  } else {
    await serviceClient.from("food_orders").delete().eq("booking_id", bookingId);
  }

  await serviceClient
    .from("bookings")
    .update({
      food_total_paise: calc.foodTotalPaise,
      extra_charges_paise: calc.extraChargesPaise,
      discount_paise: calc.discountPaise,
      final_balance_paise: calc.baseBalanceDuePaise,
      bill_status: billStatus,
      bill_updated_at: nowIso,
    })
    .eq("id", bookingId);

  const invoiceNumber = booking.booking_code.startsWith("SGT-")
    ? booking.booking_code.replace("SGT-", "INV-")
    : `INV-${booking.booking_code}`;

  await serviceClient
    .from("invoices")
    .upsert(
      {
        booking_id: bookingId,
        ...(booking.customer_id ? { customer_id: booking.customer_id } : {}),
        invoice_number: invoiceNumber,
        status: billStatus,
        edited_at: nowStamp,
        finalized_at: billStatus === "FINALIZED" ? nowStamp : null,
        updated_at: nowStamp,
      },
      { onConflict: "booking_id" }
    );

  return { booking, calc };
}

async function withUserFallback<T>(
  run: (
    client: ReturnType<typeof createServiceClient>
  ) => Promise<{ data: T; error: { message: string } | null }>
): Promise<{
  client: ReturnType<typeof createServiceClient>;
  data: T;
  error: { message: string } | null;
}> {
  const serviceClient = createServiceClient();
  const res = await run(serviceClient);
  if (!res.error) return { client: serviceClient, data: res.data, error: null };
  const userClient = (await createClient()) as unknown as ReturnType<
    typeof createServiceClient
  >;
  const retry = await run(userClient);
  return { client: userClient, data: retry.data, error: retry.error };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  let dbClient = createServiceClient();
  let [{ data: booking, error: bookingErr }, { data: orders }, { data: menu }, { data: allOrders }] =
    await Promise.all([
      dbClient
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, rooms(id, room_number, name, base_rate_paise)"
        )
        .eq("id", bookingId)
        .maybeSingle(),
      dbClient
        .from("food_orders")
        .select("id, menu_item_id, item_name_snapshot, quantity, unit_price_paise")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true }),
      dbClient
        .from("food_menu")
        .select(
          "id, name_en, name_hi, name_mr, category, item_type, unit, price_paise, current_stock, low_stock_limit, image_url, is_available, show_on_booking_site"
        )
        .eq("is_available", true)
        .order("name_en", { ascending: true }),
      dbClient
        .from("food_orders")
        .select("menu_item_id, quantity")
        .not("menu_item_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(500),
    ]);

  if (bookingErr) {
    dbClient = (await createClient()) as unknown as ReturnType<
      typeof createServiceClient
    >;
    const retry = await Promise.all([
      dbClient
        .from("bookings")
        .select(
          "id, booking_code, guest_name, guest_phone, check_in_date, check_out_date, status, room_total_paise, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, final_balance_paise, bill_status, rooms(id, room_number, name, base_rate_paise)"
        )
        .eq("id", bookingId)
        .maybeSingle(),
      dbClient
        .from("food_orders")
        .select("id, menu_item_id, item_name_snapshot, quantity, unit_price_paise")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true }),
      dbClient
        .from("food_menu")
        .select(
          "id, name_en, name_hi, name_mr, category, item_type, unit, price_paise, current_stock, low_stock_limit, image_url, is_available, show_on_booking_site"
        )
        .eq("is_available", true)
        .order("name_en", { ascending: true }),
      dbClient
        .from("food_orders")
        .select("menu_item_id, quantity")
        .not("menu_item_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    booking = retry[0].data;
    bookingErr = retry[0].error;
    orders = retry[1].data;
    menu = retry[2].data;
    allOrders = retry[3].data;
  }

  if (bookingErr) {
    return NextResponse.json({ error: bookingErr.message }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const salesCounts: Record<string, number> = {};
  for (const row of allOrders ?? []) {
    if (!row.menu_item_id) continue;
    salesCounts[row.menu_item_id] =
      (salesCounts[row.menu_item_id] ?? 0) + (row.quantity ?? 1);
  }

  return NextResponse.json({
    booking,
    items: (orders ?? []).map((o) => ({
      menuItemId: o.menu_item_id,
      itemName: o.item_name_snapshot,
      quantity: o.quantity,
      unitPricePaise: o.unit_price_paise,
    })),
    menu: (menu ?? []).map((m) => ({
      ...m,
      sales_count: salesCounts[m.id] ?? 0,
    })),
  });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = saveDraftSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid draft bill payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const {
    client: serviceClient,
    data: currentBooking,
    error: currentBookingErr,
  } = await withUserFallback(async (c) =>
    c
      .from("bookings")
      .select("id, bill_status")
      .eq("id", bookingId)
      .maybeSingle()
  );

  if (currentBookingErr) {
    return NextResponse.json(
      { error: currentBookingErr.message },
      { status: 500 }
    );
  }
  if (!currentBooking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  if (currentBooking.bill_status === "FINALIZED") {
    return NextResponse.json(
      { error: "Bill is already finalized and locked." },
      { status: 409 }
    );
  }

  const result = await syncBookingDraftItems(
    serviceClient,
    bookingId,
    parsed.data.items,
    parsed.data.extraChargesPaise,
    parsed.data.discountPaise,
    "DRAFT"
  );

  if (!result) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const room = Array.isArray(result.booking.rooms)
    ? result.booking.rooms[0]
    : result.booking.rooms;

  return NextResponse.json({
    saved: true,
    billStatus: "DRAFT",
    balanceDuePaise: result.calc.baseBalanceDuePaise,
    invoice: serializeCleanInvoice({
      bookingCode: result.booking.booking_code,
      guestName: result.booking.guest_name,
      roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
      checkInDate: result.booking.check_in_date,
      checkOutDate: result.booking.check_out_date,
      billStatus: "DRAFT",
      roomTotalPaise: result.booking.room_total_paise,
      extraChargesPaise: parsed.data.extraChargesPaise,
      discountPaise: parsed.data.discountPaise,
      advancePaidPaise: result.booking.advance_paid_paise,
      items: parsed.data.items,
    }),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = finalizeActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bill action payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { action, items, extraChargesPaise, discountPaise, idempotencyKey } =
    parsed.data;

  const {
    client: serviceClient,
    data: existingBookingCheck,
    error: existingBookingCheckErr,
  } = await withUserFallback(async (c) =>
    c
      .from("bookings")
      .select(
        "id, booking_code, guest_name, check_in_date, check_out_date, room_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, bill_status, rooms(room_number, name)"
      )
      .eq("id", bookingId)
      .maybeSingle()
  );

  if (existingBookingCheckErr) {
    return NextResponse.json(
      { error: existingBookingCheckErr.message },
      { status: 500 }
    );
  }
  if (!existingBookingCheck) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (action === "FINALIZE_CASH") {
    const existingBooking = existingBookingCheck;

    if (existingBooking.bill_status === "FINALIZED") {
      const room = Array.isArray(existingBooking.rooms)
        ? existingBooking.rooms[0]
        : existingBooking.rooms;
      return NextResponse.json({
        finalized: true,
        alreadyFinalized: true,
        invoice: serializeCleanInvoice({
          bookingCode: existingBooking.booking_code,
          guestName: existingBooking.guest_name,
          roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
          checkInDate: existingBooking.check_in_date,
          checkOutDate: existingBooking.check_out_date,
          billStatus: "FINALIZED",
          roomTotalPaise: existingBooking.room_total_paise,
          extraChargesPaise: existingBooking.extra_charges_paise ?? 0,
          discountPaise: existingBooking.discount_paise,
          advancePaidPaise: existingBooking.advance_paid_paise,
          items,
        }),
      });
    }

    if (idempotencyKey) {
      const { data: existingPay } = await serviceClient
        .from("payments")
        .select("id")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existingPay) {
        return NextResponse.json({ finalized: true, deduplicated: true });
      }
    }

    const synced = await syncBookingDraftItems(
      serviceClient,
      bookingId,
      items,
      extraChargesPaise,
      discountPaise,
      "FINALIZED"
    );

    if (!synced) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const { booking, calc } = synced;

    if (calc.baseBalanceDuePaise > 0) {
      await serviceClient.from("payments").insert({
        booking_id: bookingId,
        payment_type: "BALANCE",
        mode: "CASH",
        base_amount_paise: calc.baseBalanceDuePaise,
        convenience_fee_paise: 0,
        gross_amount_paise: calc.baseBalanceDuePaise,
        notes: "POS Cash Settlement",
        recorded_by: auth.userId,
        idempotency_key: idempotencyKey ?? null,
      });
    }

    // Deduct retail stock for RETAIL items in the finalized bill
    const menuIds = items
      .map((i) => i.menuItemId)
      .filter((id): id is string => Boolean(id));
    if (menuIds.length > 0) {
      const { data: menuRows } = await serviceClient
        .from("food_menu")
        .select("id, item_type, current_stock")
        .in("id", menuIds);

      const menuMap = new Map((menuRows ?? []).map((m) => [m.id, m]));
      for (const item of items) {
        if (!item.menuItemId) continue;
        const m = menuMap.get(item.menuItemId);
        if (m && m.item_type === "RETAIL") {
          const nextStock = Math.max(0, (m.current_stock ?? 0) - item.quantity);
          await serviceClient
            .from("food_menu")
            .update({ current_stock: nextStock })
            .eq("id", m.id);
        }
      }
    }

    await serviceClient
      .from("bookings")
      .update({
        advance_paid_paise:
          booking.advance_paid_paise + calc.baseBalanceDuePaise,
        final_balance_paise: 0,
        bill_status: "FINALIZED",
        is_locked: true,
        status: "CHECKED_OUT",
        bill_updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);

    const room = Array.isArray(booking.rooms)
      ? booking.rooms[0]
      : booking.rooms;

    const { data: finalizedRoomRows } = await serviceClient
      .from("booking_rooms")
      .select(
        "id, room_id, check_in_date, check_out_date, nightly_rate_paise, selected_mode, status, rooms(room_number, name)"
      )
      .eq("booking_id", bookingId);

    const finalizedRoomLines = (finalizedRoomRows ?? []).map((br) => {
      const r = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
      const nights = Math.max(
        1,
        Math.round(
          (new Date(br.check_out_date).getTime() -
            new Date(br.check_in_date).getTime()) /
            86400000
        ) || 1
      );
      return {
        bookingRoomId: br.id,
        roomId: br.room_id,
        roomNumber: r?.room_number ?? "",
        roomName: r?.name ?? "Room",
        selectedMode: br.selected_mode,
        status: br.status,
        nights,
        nightlyRatePaise: br.nightly_rate_paise,
        totalPaise: br.nightly_rate_paise * nights,
      };
    });

    return NextResponse.json({
      finalized: true,
      invoice: serializeCleanInvoice({
        bookingCode: booking.booking_code,
        guestName: booking.guest_name,
        roomLabel: room ? `Room ${room.room_number} (${room.name})` : "Room",
        checkInDate: booking.check_in_date,
        checkOutDate: booking.check_out_date,
        billStatus: "FINALIZED",
        roomTotalPaise: booking.room_total_paise,
        extraChargesPaise,
        discountPaise,
        advancePaidPaise: booking.advance_paid_paise,
        roomLines: finalizedRoomLines,
        items,
      }),
    });
  }

  // CREATE_RAZORPAY_ORDER
  const synced = await syncBookingDraftItems(
    serviceClient,
    bookingId,
    items,
    extraChargesPaise,
    discountPaise,
    "DRAFT"
  );

  if (!synced) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const { booking, calc } = synced;
  const cashPartPaise = parsed.data.cashPartPaise ?? 0;
  const split = calculateSplitPaymentGrossUp({
    baseBalanceDuePaise: calc.baseBalanceDuePaise,
    cashPartPaise,
  });

  if (split.cashPartPaise > 0) {
    await serviceClient.from("payments").insert({
      booking_id: booking.id,
      payment_type: "BALANCE",
      mode: "CASH",
      base_amount_paise: split.cashPartPaise,
      convenience_fee_paise: 0,
      gross_amount_paise: split.cashPartPaise,
      notes: "POS Split Payment (Cash Part)",
      recorded_by: auth.userId,
    });

    const newAdvancePaid = booking.advance_paid_paise + split.cashPartPaise;
    const newFinalBalance = Math.max(
      0,
      calc.baseBalanceDuePaise - split.cashPartPaise
    );
    await serviceClient
      .from("bookings")
      .update({
        advance_paid_paise: newAdvancePaid,
        final_balance_paise: newFinalBalance,
      })
      .eq("id", booking.id);
  }

  if (split.remainingOnlineBasePaise <= 0) {
    return NextResponse.json(
      { error: "Balance due is zero; no online payment needed" },
      { status: 400 }
    );
  }

  const order = await createRazorpayAdvanceOrder({
    amountPaise: split.onlineGrossUp.grossAmountPaise,
    receipt: `${booking.booking_code}-BAL`,
    notes: {
      bookingId: booking.id,
      bookingCode: booking.booking_code,
      paymentType: "BALANCE",
      baseAmountPaise: String(split.onlineGrossUp.baseAmountPaise),
      convenienceFeePaise: String(split.onlineGrossUp.convenienceFeePaise),
    },
  });

  await serviceClient
    .from("bookings")
    .update({ razorpay_order_id: order.id })
    .eq("id", booking.id);

  return NextResponse.json({
    orderId: order.id,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
    cashPartPaise: split.cashPartPaise,
    baseAmountPaise: split.onlineGrossUp.baseAmountPaise,
    convenienceFeePaise: split.onlineGrossUp.convenienceFeePaise,
    grossAmountPaise: split.onlineGrossUp.grossAmountPaise,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = patchBillActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bill patch payload" },
      { status: 400 }
    );
  }

  const {
    client: serviceClient,
    data: booking,
    error: patchBookingErr,
  } = await withUserFallback(async (c) =>
    c
      .from("bookings")
      .select(
        "id, homestay_id, room_id, booking_code, check_in_date, check_out_date, adults, food_total_paise, extra_charges_paise, discount_paise, advance_paid_paise, bill_status"
      )
      .eq("id", bookingId)
      .maybeSingle()
  );

  if (patchBookingErr) {
    return NextResponse.json(
      { error: patchBookingErr.message },
      { status: 500 }
    );
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (parsed.data.action === "UNLOCK_BILL") {
    if (auth.role !== "owner") {
      return NextResponse.json(
        { error: "Only the Owner can unlock a finalized bill" },
        { status: 403 }
      );
    }

    await serviceClient
      .from("bookings")
      .update({ bill_status: "DRAFT", is_locked: false })
      .eq("id", bookingId);

    await writeAuditLog({
      homestayId: booking.homestay_id,
      actorId: auth.userId,
      actorRole: auth.role,
      action: "UNLOCK_FINALIZED_BILL",
      entityType: "booking",
      entityId: booking.id,
      reason: parsed.data.reason,
      metadata: { bookingCode: booking.booking_code },
    });

    return NextResponse.json({ unlocked: true, billStatus: "DRAFT" });
  }

  if (parsed.data.action === "SAVE_INVOICE_TEMPLATE") {
    const nowStamp = new Date().toISOString();
    const invoiceNumber = booking.booking_code.startsWith("SGT-")
      ? booking.booking_code.replace("SGT-", "INV-")
      : `INV-${booking.booking_code}`;
    await serviceClient.from("invoices").upsert(
      {
        booking_id: booking.id,
        invoice_number: invoiceNumber,
        template_id: parsed.data.templateId,
        status: booking.bill_status,
        edited_by: auth.userId,
        edited_at: nowStamp,
        updated_at: nowStamp,
      },
      { onConflict: "booking_id" }
    );
    return NextResponse.json({
      saved: true,
      templateId: parsed.data.templateId,
      editedAt: nowStamp,
      invoiceNumber,
    });
  }

  if (parsed.data.action === "TOGGLE_ROOM_MODE") {
    const mode = parsed.data.mode;

    // Fetch ALL booking_rooms rows for this booking so multi-room bookings
    // switch every active room (AC <-> Non-AC) across all nights accurately.
    const { data: bookingRoomRows } = await serviceClient
      .from("booking_rooms")
      .select(
        "id, room_id, check_in_date, check_out_date, nightly_rate_paise, selected_mode, status, rooms(room_number, name)"
      )
      .eq("booking_id", booking.id);

    const activeBookingRooms = (bookingRoomRows ?? []).filter(
      (br) => br.status !== "CHECKED_OUT" && br.status !== "CANCELLED"
    );

    if (activeBookingRooms.length > 0) {
      const roomIds = Array.from(
        new Set(activeBookingRooms.map((br) => br.room_id))
      );
      const [{ data: roomsData }, { data: seasonalAll }] = await Promise.all([
        serviceClient
          .from("rooms")
          .select(
            "id, room_number, name, base_rate_paise, weekend_rate_paise, non_ac_rate_paise, extra_adult_rate_paise, discount_enabled, discount_percent"
          )
          .in("id", roomIds),
        serviceClient
          .from("seasonal_pricing")
          .select("room_id, start_date, end_date, nightly_rate_paise")
          .in("room_id", roomIds),
      ]);

      const roomMap = new Map(
        (roomsData ?? []).map((r) => [r.id, r])
      );

      let newRoomTotalPaise = 0;
      const updatedRoomLines: Array<{
        bookingRoomId: string;
        roomId: string;
        roomNumber: string;
        roomName: string;
        selectedMode: "AC" | "NON_AC";
        status: string;
        nights: number;
        nightlyRatePaise: number;
        totalPaise: number;
      }> = [];

      // Keep checked-out room totals if this was a partial split booking
      for (const br of bookingRoomRows ?? []) {
        if (br.status === "CHECKED_OUT") {
          const rJoin = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
          const nights = Math.max(
            1,
            Math.round(
              (new Date(br.check_out_date).getTime() -
                new Date(br.check_in_date).getTime()) /
                86400000
            ) || 1
          );
          const total = br.nightly_rate_paise * nights;
          newRoomTotalPaise += total;
          updatedRoomLines.push({
            bookingRoomId: br.id,
            roomId: br.room_id,
            roomNumber: rJoin?.room_number ?? "",
            roomName: rJoin?.name ?? "Room",
            selectedMode: (br.selected_mode === "NON_AC" ? "NON_AC" : "AC"),
            status: br.status,
            nights,
            nightlyRatePaise: br.nightly_rate_paise,
            totalPaise: total,
          });
        }
      }

      for (let i = 0; i < activeBookingRooms.length; i++) {
        const br = activeBookingRooms[i];
        const room = roomMap.get(br.room_id);
        const rJoin = Array.isArray(br.rooms) ? br.rooms[0] : br.rooms;
        if (!room) continue;

        const effectiveBase =
          mode === "NON_AC" && room.non_ac_rate_paise && room.non_ac_rate_paise > 0
            ? room.non_ac_rate_paise
            : room.base_rate_paise;

        const roomSeasonal = (seasonalAll ?? []).filter(
          (s) =>
            s.room_id === br.room_id &&
            s.start_date <= br.check_out_date &&
            s.end_date >= br.check_in_date
        );

        const pricing = calculateRoomPricing({
          baseRatePaise: effectiveBase,
          weekendRatePaise: mode === "NON_AC" ? null : room.weekend_rate_paise,
          extraAdultRatePaise: room.extra_adult_rate_paise,
          adults: i === 0 ? booking.adults : 1,
          checkInDate: br.check_in_date,
          checkOutDate: br.check_out_date,
          seasonalRates: mode === "NON_AC" ? [] : roomSeasonal,
          discountEnabled: room.discount_enabled,
          discountPercent: room.discount_percent,
        });

        const nightlyRatePaise = Math.round(
          pricing.roomTotalPaise / pricing.nights
        );
        const lineTotalPaise = nightlyRatePaise * pricing.nights;

        await serviceClient
          .from("booking_rooms")
          .update({
            selected_mode: mode,
            nightly_rate_paise: nightlyRatePaise,
          })
          .eq("id", br.id);

        newRoomTotalPaise += lineTotalPaise;
        updatedRoomLines.push({
          bookingRoomId: br.id,
          roomId: br.room_id,
          roomNumber: room.room_number || rJoin?.room_number || "",
          roomName: room.name || rJoin?.name || "Room",
          selectedMode: mode,
          status: br.status,
          nights: pricing.nights,
          nightlyRatePaise,
          totalPaise: lineTotalPaise,
        });
      }

      // Also keep final_balance_paise exact
      const newBalance = Math.max(
        0,
        newRoomTotalPaise +
          booking.food_total_paise +
          (booking.extra_charges_paise ?? 0) -
          booking.discount_paise -
          booking.advance_paid_paise
      );

      await serviceClient
        .from("bookings")
        .update({
          room_total_paise: newRoomTotalPaise,
          final_balance_paise: newBalance,
          bill_updated_at: new Date().toISOString(),
        })
        .eq("id", booking.id);

      return NextResponse.json({
        updated: true,
        mode,
        roomTotalPaise: newRoomTotalPaise,
        finalBalancePaise: newBalance,
        roomLines: updatedRoomLines,
      });
    }

    // Fallback for legacy single-room booking without booking_rooms rows
    const { data: room } = await serviceClient
      .from("rooms")
      .select(
        "id, room_number, name, base_rate_paise, weekend_rate_paise, non_ac_rate_paise, extra_adult_rate_paise, discount_enabled, discount_percent"
      )
      .eq("id", booking.room_id)
      .maybeSingle();

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const effectiveBase =
      mode === "NON_AC" && room.non_ac_rate_paise && room.non_ac_rate_paise > 0
        ? room.non_ac_rate_paise
        : room.base_rate_paise;

    const { data: seasonalRates } = await serviceClient
      .from("seasonal_pricing")
      .select("start_date, end_date, nightly_rate_paise")
      .eq("room_id", booking.room_id)
      .lte("start_date", booking.check_out_date)
      .gte("end_date", booking.check_in_date);

    const pricing = calculateRoomPricing({
      baseRatePaise: effectiveBase,
      weekendRatePaise: mode === "NON_AC" ? null : room.weekend_rate_paise,
      extraAdultRatePaise: room.extra_adult_rate_paise,
      adults: booking.adults,
      checkInDate: booking.check_in_date,
      checkOutDate: booking.check_out_date,
      seasonalRates: mode === "NON_AC" ? [] : (seasonalRates ?? []),
      discountEnabled: room.discount_enabled,
      discountPercent: room.discount_percent,
    });

    const newBalance = Math.max(
      0,
      pricing.roomTotalPaise +
        booking.food_total_paise +
        (booking.extra_charges_paise ?? 0) -
        booking.discount_paise -
        booking.advance_paid_paise
    );

    await serviceClient
      .from("bookings")
      .update({
        room_total_paise: pricing.roomTotalPaise,
        final_balance_paise: newBalance,
        bill_updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id);

    const nightlyRatePaise = Math.round(pricing.roomTotalPaise / pricing.nights);
    return NextResponse.json({
      updated: true,
      mode,
      roomTotalPaise: pricing.roomTotalPaise,
      finalBalancePaise: newBalance,
      roomLines: [
        {
          roomId: room.id,
          roomNumber: room.room_number,
          roomName: room.name,
          selectedMode: mode,
          nights: pricing.nights,
          nightlyRatePaise,
          totalPaise: pricing.roomTotalPaise,
        },
      ],
    });
  }

  // EXTEND_STAY
  const { checkInDate, checkOutDate } = parsed.data;
  if (checkOutDate <= checkInDate) {
    return NextResponse.json(
      { error: "Check-out date must be after check-in date" },
      { status: 400 }
    );
  }

  const { data: room } = await serviceClient
    .from("rooms")
    .select(
      "id, base_rate_paise, weekend_rate_paise, extra_adult_rate_paise, discount_enabled, discount_percent"
    )
    .eq("id", booking.room_id)
    .maybeSingle();

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  const { data: conflicts } = await serviceClient
    .from("bookings")
    .select("id")
    .eq("room_id", booking.room_id)
    .neq("id", booking.id)
    .lt("check_in_date", checkOutDate)
    .gt("check_out_date", checkInDate)
    .in("status", ["CONFIRMED", "CHECKED_IN"]);

  if (conflicts && conflicts.length > 0) {
    return NextResponse.json(
      { error: "Selected dates conflict with another confirmed stay" },
      { status: 409 }
    );
  }

  const { data: seasonalRates } = await serviceClient
    .from("seasonal_pricing")
    .select("start_date, end_date, nightly_rate_paise")
    .eq("room_id", booking.room_id)
    .lte("start_date", checkOutDate)
    .gte("end_date", checkInDate);

  const pricing = calculateRoomPricing({
    baseRatePaise: room.base_rate_paise,
    weekendRatePaise: room.weekend_rate_paise,
    extraAdultRatePaise: room.extra_adult_rate_paise,
    adults: booking.adults,
    checkInDate,
    checkOutDate,
    seasonalRates: seasonalRates ?? [],
    discountEnabled: room.discount_enabled,
    discountPercent: room.discount_percent,
  });

  const newBalance = Math.max(
    0,
    pricing.roomTotalPaise +
      booking.food_total_paise +
      (booking.extra_charges_paise ?? 0) -
      booking.discount_paise -
      booking.advance_paid_paise
  );

  await serviceClient
    .from("bookings")
    .update({
      check_in_date: checkInDate,
      check_out_date: checkOutDate,
      room_total_paise: pricing.roomTotalPaise,
      final_balance_paise: newBalance,
      bill_updated_at: new Date().toISOString(),
    })
    .eq("id", booking.id);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "EXTEND_STAY_DATES",
    entityType: "booking",
    entityId: booking.id,
    reason: `Stay dates updated to ${checkInDate} -> ${checkOutDate}`,
    metadata: {
      oldCheckIn: booking.check_in_date,
      oldCheckOut: booking.check_out_date,
      newRoomTotalPaise: pricing.roomTotalPaise,
    },
  });

  return NextResponse.json({
    updated: true,
    checkInDate,
    checkOutDate,
    roomTotalPaise: pricing.roomTotalPaise,
    finalBalancePaise: newBalance,
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ bookingId: string }> }
) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { bookingId } = await context.params;
  if (!z.string().uuid().safeParse(bookingId).success) {
    return NextResponse.json({ error: "Invalid booking ID" }, { status: 400 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = pinDeleteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Security PIN and reason are required" },
      { status: 400 }
    );
  }

  const {
    client: serviceClient,
    data: booking,
    error: delBookingErr,
  } = await withUserFallback(async (c) =>
    c
      .from("bookings")
      .select("id, homestay_id, booking_code, bill_status")
      .eq("id", bookingId)
      .maybeSingle()
  );

  if (delBookingErr) {
    return NextResponse.json({ error: delBookingErr.message }, { status: 500 });
  }
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const { data: homestay } = await serviceClient
    .from("homestays")
    .select("id, delete_pin_hash")
    .limit(1)
    .maybeSingle();

  const pinValid = verifyDeletePin(parsed.data.pin, homestay?.delete_pin_hash);
  if (!pinValid) {
    await writeAuditLog({
      homestayId: booking.homestay_id,
      actorId: auth.userId,
      actorRole: auth.role,
      action: "DELETE_PIN_FAILED",
      entityType: "booking",
      entityId: booking.id,
      reason: parsed.data.reason,
      metadata: { bookingCode: booking.booking_code },
    });
    return NextResponse.json(
      { error: "Invalid Security PIN. Deletion blocked." },
      { status: 403 }
    );
  }

  await serviceClient
    .from("bookings")
    .update({
      is_archived: true,
      deleted_at: new Date().toISOString(),
      deleted_by: auth.userId,
      status: "CANCELLED",
    })
    .eq("id", booking.id);

  await serviceClient
    .from("booking_rooms")
    .update({ status: "CANCELLED" })
    .eq("booking_id", booking.id);

  await writeAuditLog({
    homestayId: booking.homestay_id,
    actorId: auth.userId,
    actorRole: auth.role,
    action: "PIN_ARCHIVE_BOOKING",
    entityType: "booking",
    entityId: booking.id,
    reason: parsed.data.reason,
    metadata: {
      bookingCode: booking.booking_code,
      previousBillStatus: booking.bill_status,
    },
  });

  return NextResponse.json({ deleted: true, id: booking.id });
}
