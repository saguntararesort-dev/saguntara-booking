import crypto from "crypto";
import { NextResponse } from "next/server";
import { staffSignupSchema } from "@/lib/validations/auth";
import { createServiceClient } from "@/lib/supabase/server";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = staffSignupSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid signup details",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const serviceClient = createServiceClient();

    // Check if an owner already exists in the system
    const { count: ownerCount, error: countError } = await serviceClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "owner");

    if (countError) {
      return NextResponse.json(
        { error: "Unable to verify staff bootstrap status" },
        { status: 500 }
      );
    }

    const isFirstOwnerBootstrap = (ownerCount ?? 0) === 0;
    const configuredInviteCode = process.env.STAFF_SIGNUP_INVITE_CODE ?? "";

    if (!isFirstOwnerBootstrap) {
      if (
        !configuredInviteCode ||
        !input.inviteCode ||
        !safeCompare(input.inviteCode, configuredInviteCode)
      ) {
        return NextResponse.json(
          {
            error:
              "An owner account already exists. A valid Staff Invite Code is required to register additional staff.",
          },
          { status: 403 }
        );
      }
    }

    const assignedRole = isFirstOwnerBootstrap ? "owner" : input.role;

    const { data: created, error: createError } =
      await serviceClient.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: {
          full_name: input.fullName,
        },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? "Failed to create staff user" },
        { status: 400 }
      );
    }

    const { error: profileError } = await serviceClient
      .from("profiles")
      .upsert({
        id: created.user.id,
        full_name: input.fullName,
        email: input.email,
        role: assignedRole,
      });

    if (profileError) {
      return NextResponse.json(
        { error: "Account created, but failed to assign role" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: `Account created with ${assignedRole} role. You can sign in now.`,
        role: assignedRole,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[staff-signup]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
