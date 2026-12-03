import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("UPI Offline Mesh — UX, Accessibility & End-to-End Verification", () => {
  test("first-time user clarity, 3-step settlement flow, and Attack Studio", async ({ page }) => {
    await page.goto("/");

    // 1. Immediate clarity above the fold
    await expect(page.getByText("Zero-Internet Payment Protocol")).toBeVisible();
    await expect(page.getByText("Sign Offline")).toBeVisible();
    await expect(page.getByText("Relay via BLE Mesh")).toBeVisible();
    await expect(page.getByText("Settle at 4G Bridge")).toBeVisible();
    await expect(page.getByText("Core Online")).toBeVisible({ timeout: 15_000 });

    // 2. Step 01: Sign & Broadcast via BLE
    await page.getByRole("button", { name: "₹100" }).click();
    await page.getByRole("button", { name: /Sign & Broadcast via BLE/i }).click();
    await expect(page.getByText(/Buffered:/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Wire Protocol Dissector")).toBeVisible();

    // 3. Step 02: Multi-hop BLE Gossip until 4G bridge receives packet
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: /Run Gossip Hop/i }).click();
      await page.waitForTimeout(300);
    }
    await expect(page.getByText(/1 ready at bridge/i)).toBeVisible({ timeout: 10_000 });

    // 4. Step 03: Flush Bridges to Core & verify ledger settlement
    await page.getByRole("button", { name: /Flush Bridges to Core/i }).click();
    await expect(page.getByText("Latest Payment Settled")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("SETTLED").first()).toBeVisible();

    // 5. Security Attack Studio tab & real defense checks
    await page.getByRole("tab", { name: /Security Attack Studio/i }).click();
    await page.getByRole("button", { name: /Simulate Offline Fork/i }).click();
    await expect(page.getByText("DEFENSE CONFIRMED")).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /Fire 5-Node Storm/i }).click();
    await expect(page.getByText("5-Bridge Duplicate Storm Absorbed")).toBeVisible({
      timeout: 10_000,
    });
  });

  test("WCAG 2.1 AA accessibility audit (Light & Dark) and Escape modal dismissal", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Core Online")).toBeVisible({ timeout: 15_000 });

    // Light mode audit
    const lightScan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      lightScan.violations.filter((v) => v.impact === "critical" || v.impact === "serious")
    ).toEqual([]);

    // Keyboard Escape closes Crypto Specs modal
    await page.getByRole("button", { name: /Crypto Specs/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Dark mode audit
    await page.getByRole("button", { name: /Switch to dark mode/i }).click();
    const darkScan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      darkScan.violations.filter((v) => v.impact === "critical" || v.impact === "serious")
    ).toEqual([]);
  });

  test("mobile viewport has zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByText("UPI Offline Mesh")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  });
});
