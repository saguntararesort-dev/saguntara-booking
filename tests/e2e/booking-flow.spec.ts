import { expect, test } from "@playwright/test";

test.describe("Saguntara Homestay Guest Search-to-Checkout Flow", () => {
  test("searches rooms, opens 50% advance booking form, and submits reservation", async ({
    page,
  }) => {
    await page.route("**/api/rooms/search*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          rooms: [
            {
              id: "00000000-0000-0000-0000-000000000101",
              name: "Konkan Breeze AC Suite",
              room_number: "101",
              category: "AC",
              base_rate_paise: 320000,
              max_adults: 3,
              max_children: 2,
              amenities: ["Split AC", "Wi-Fi", "Hot Water"],
              description: "Spacious AC room",
              pricing: {
                nights: 2,
                roomTotalPaise: 640000,
                advanceAmountPaise: 320000,
              },
            },
          ],
        }),
      });
    });

    await page.route("**/api/bookings/create-order", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          bookingId: "bk-e2e-1",
          bookingCode: "SGT-20261220-E2E1",
          razorpayOrderId: "order_e2e_123",
          advanceAmountPaise: 320000,
          roomTotalPaise: 640000,
        }),
      });
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Saguntara Homestay/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /Search Rooms/i }).click();
    await expect(page.getByText(/50% Advance/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Book Now/i }).first().click();

    await page.getByPlaceholder("Full Name").fill("Meera Kulkarni");
    await page
      .getByPlaceholder("10-digit Mobile (e.g. 9876543210)")
      .fill("9876543210");
    await page
      .getByLabel(/I have read and agree to the Booking, Food, and Cancellation/i)
      .check();
    await page
      .getByRole("button", { name: /Proceed to 50% Advance Payment/i })
      .click();

    await expect(
      page.getByText(/Reservation SGT-20261220-E2E1 soft-locked for 15 minutes/i)
    ).toBeVisible();
  });

  test("protects /dashboard and serves Razorpay KYC pages", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    for (const path of [
      "/tour",
      "/my-bookings",
      "/contact",
      "/cancellation-policy",
      "/terms",
      "/privacy",
    ]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
    }
  });
});
