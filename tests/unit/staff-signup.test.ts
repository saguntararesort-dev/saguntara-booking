import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as staffSignup } from "@/app/api/auth/staff-signup/route";

let mockOwnerCount = 0;

vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: async () => ({ count: mockOwnerCount, error: null }),
          }),
          upsert: async () => ({ error: null }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
    auth: {
      admin: {
        createUser: async ({ email }: { email: string }) => ({
          data: { user: { id: "user-new-1", email } },
          error: null,
        }),
      },
    },
  })),
}));

describe("POST /api/auth/staff-signup", () => {
  beforeEach(() => {
    mockOwnerCount = 0;
    delete process.env.STAFF_SIGNUP_INVITE_CODE;
  });

  it("allows first owner bootstrap when no owner exists", async () => {
    const res = await staffSignup(
      new Request("http://localhost:3000/api/auth/staff-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "First Owner",
          email: "owner@saguntarahomestay.in",
          password: "StrongPassword123",
          role: "owner",
        }),
      })
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.role).toBe("owner");
  });

  it("blocks unauthenticated signup once an owner already exists without valid invite code", async () => {
    mockOwnerCount = 1;
    process.env.STAFF_SIGNUP_INVITE_CODE = "SECRET-INVITE-99";

    const res = await staffSignup(
      new Request("http://localhost:3000/api/auth/staff-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Attacker",
          email: "evil@example.com",
          password: "StrongPassword123",
          role: "owner",
          inviteCode: "wrong-code",
        }),
      })
    );
    expect(res.status).toBe(403);
  });
});
