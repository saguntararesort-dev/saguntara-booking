import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createClient, createServiceClient } from "@/lib/supabase/server";

const safeTextRegex = /^[^<>`$;\\]*$/;

function normalizeMobile10(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

const createCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(120).regex(safeTextRegex),
  phone: z
    .string()
    .trim()
    .transform(normalizeMobile10)
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit mobile required")),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(300).regex(safeTextRegex).optional().or(z.literal("")),
  idType: z.string().trim().max(40).regex(safeTextRegex).optional().or(z.literal("")),
  idNumber: z.string().trim().max(60).regex(safeTextRegex).optional().or(z.literal("")),
});

export async function GET(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const dbClient = await createClient();
  const [{ data: customers, error }, { data: activeBookings }] = await Promise.all([
    dbClient
      .from("customers")
      .select("id, full_name, phone, email, address, id_type, id_number, created_at")
      .order("full_name", { ascending: true })
      .limit(100),
    dbClient
      .from("bookings")
      .select("id, customer_id, guest_phone, status, booking_code")
      .in("status", ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"])
      .eq("is_archived", false),
  ]);

  if (error) {
    // Graceful fallback if 0017 migration hasn't been applied yet
    const { data: bookingRows } = await dbClient
      .from("bookings")
      .select("id, guest_name, guest_phone, guest_email, status, booking_code, created_at")
      .eq("is_archived", false)
      .order("created_at", { ascending: false })
      .limit(100);

    const seen = new Map<
      string,
      {
        id: string;
        full_name: string;
        phone: string;
        email: string | null;
        address: string | null;
        id_type: string | null;
        id_number: string | null;
        hasActiveStay: boolean;
        activeBookingId: string | null;
      }
    >();

    for (const b of bookingRows ?? []) {
      const norm = normalizeMobile10(b.guest_phone);
      if (!norm || seen.has(norm)) continue;
      const isActive =
        b.status === "CONFIRMED" ||
        b.status === "CHECKED_IN" ||
        b.status === "PENDING_PAYMENT";
      seen.set(norm, {
        id: b.id,
        full_name: b.guest_name,
        phone: norm,
        email: b.guest_email,
        address: null,
        id_type: null,
        id_number: null,
        hasActiveStay: isActive,
        activeBookingId: isActive ? b.id : null,
      });
    }

    const list = Array.from(seen.values()).filter(
      (c) =>
        !q ||
        c.full_name.toLowerCase().includes(q) ||
        c.phone.includes(q)
    );
    return NextResponse.json({ customers: list.slice(0, 25) });
  }

  const activeByCustomerId = new Map<string, string>();
  const activeByPhone = new Map<string, string>();
  for (const b of activeBookings ?? []) {
    if (b.customer_id) activeByCustomerId.set(b.customer_id, b.id);
    if (b.guest_phone) activeByPhone.set(normalizeMobile10(b.guest_phone), b.id);
  }

  const enriched = (customers ?? [])
    .map((c) => {
      const activeBookingId =
        activeByCustomerId.get(c.id) ?? activeByPhone.get(normalizeMobile10(c.phone)) ?? null;
      return {
        ...c,
        hasActiveStay: Boolean(activeBookingId),
        activeBookingId,
      };
    })
    .filter(
      (c) =>
        !q ||
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );

  return NextResponse.json({ customers: enriched.slice(0, 25) });
}

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createCustomerSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid customer details",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  let dbClient = createServiceClient();
  let { data: homestay, error: hsErr } = await dbClient
    .from("homestays")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (hsErr) {
    dbClient = (await createClient()) as unknown as ReturnType<
      typeof createServiceClient
    >;
    const retry = await dbClient.from("homestays").select("id").limit(1).maybeSingle();
    homestay = retry.data;
    hsErr = retry.error;
  }

  const { data: customer, error } = await dbClient
    .from("customers")
    .upsert(
      {
        homestay_id: homestay?.id ?? null,
        full_name: d.fullName,
        phone: d.phone,
        email: d.email || null,
        address: d.address || null,
        id_type: d.idType || null,
        id_number: d.idNumber || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "phone" }
    )
    .select("*")
    .single();

  if (error || !customer) {
    // Graceful fallback if 0017 migration hasn't been applied on remote DB yet
    return NextResponse.json({
      customer: {
        id: "",
        full_name: d.fullName,
        phone: d.phone,
        email: d.email || null,
        address: d.address || null,
        id_type: d.idType || null,
        id_number: d.idNumber || null,
        hasActiveStay: false,
        activeBookingId: null,
      },
      persisted: false,
    });
  }

  return NextResponse.json({
    customer: {
      ...customer,
      hasActiveStay: false,
      activeBookingId: null,
    },
  });
}
