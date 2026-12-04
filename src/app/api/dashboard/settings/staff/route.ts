import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/rbac";
import { createStaffMemberSchema } from "@/lib/validations/auth";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeApiRole(["owner"]);
  if (!auth.ok) return auth.response;

  const rawBody = await request.json().catch(() => null);
  const parsed = createStaffMemberSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid staff payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const serviceClient = createServiceClient();

  const { data: created, error: createError } =
    await serviceClient.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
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
      role: input.role,
    });

  if (profileError) {
    return NextResponse.json(
      { error: "User created, but role assignment failed" },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      staff: {
        id: created.user.id,
        email: input.email,
        fullName: input.fullName,
        role: input.role,
      },
    },
    { status: 201 }
  );
}
