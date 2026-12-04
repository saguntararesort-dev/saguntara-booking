import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authorizeApiRole,
  canAccessDashboard,
  canAccessOwnerFinance,
} from "@/lib/auth/rbac";
import { GET as getExpenses } from "@/app/api/dashboard/expenses/route";

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }),
  })),
}));

describe("RBAC enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces pure role helpers strictly", () => {
    expect(canAccessOwnerFinance("owner")).toBe(true);
    expect(canAccessOwnerFinance("manager")).toBe(false);
    expect(canAccessOwnerFinance("guest")).toBe(false);

    expect(canAccessDashboard("owner")).toBe(true);
    expect(canAccessDashboard("manager")).toBe(true);
    expect(canAccessDashboard("guest")).toBe(false);
  });

  it("returns 401 for unauthenticated requests to owner endpoints", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const res = await getExpenses();
    expect(res.status).toBe(401);
  });

  it("returns 403 Forbidden when manager or guest requests /api/dashboard/expenses", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u-mgr", email: "m@s.in" } } });
    mockMaybeSingle.mockResolvedValue({ data: { role: "manager" } });

    const mgrRes = await getExpenses();
    expect(mgrRes.status).toBe(403);

    mockMaybeSingle.mockResolvedValue({ data: { role: "guest" } });
    const guestRes = await getExpenses();
    expect(guestRes.status).toBe(403);
  });

  it("grants access when user has owner role", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u-own", email: "o@s.in" } } });
    mockMaybeSingle.mockResolvedValue({ data: { role: "owner" } });

    const auth = await authorizeApiRole(["owner"]);
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      expect(auth.role).toBe("owner");
    }
  });
});
