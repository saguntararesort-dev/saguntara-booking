import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export function canAccessOwnerFinance(role: UserRole | null | undefined): boolean {
  return role === "owner";
}

export function canAccessDashboard(role: UserRole | null | undefined): boolean {
  return role === "owner" || role === "manager";
}

export async function getCurrentUserWithRole(): Promise<{
  userId: string;
  email: string | null;
  role: UserRole;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    role: profile?.role ?? "guest",
  };
}

export async function authorizeApiRole(allowedRoles: UserRole[]): Promise<
  | { ok: true; userId: string; role: UserRole }
  | { ok: false; response: NextResponse }
> {
  const session = await getCurrentUserWithRole();

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return {
    ok: true,
    userId: session.userId,
    role: session.role,
  };
}
