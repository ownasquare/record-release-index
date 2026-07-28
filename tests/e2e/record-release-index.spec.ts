import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

function releaseZip(): Buffer {
  return Buffer.from(
    zipSync(
      {
        "correspondence/notice.txt": strToU8("Public meeting notice"),
        "correspondence/notice-copy.txt": strToU8("Public meeting notice"),
        "exports/request-log.csv": strToU8("request,status\nR-100,closed\n"),
        "notes/empty.txt": new Uint8Array(),
        "readme.txt": strToU8("Synthetic browser-test fixture only."),
      },
      { level: 6 },
    ),
  );
}

async function loadRelease(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.locator("#zip-input").setInputFiles({
    name: "synthetic-public-records.zip",
    mimeType: "application/zip",
    buffer: releaseZip(),
  });
  await expect(
    page.getByRole("heading", { name: "Inventory ready" }),
  ).toBeVisible();
}

test("first use exposes one essential start interaction", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Know exactly what is in the release ZIP.",
    }),
  ).toBeVisible();
  await expect(page.locator("#zip-input")).toBeVisible();
  await expect(
    page.getByText("The inventory starts automatically."),
  ).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Choose a records ZIP" }),
  ).toBeVisible();
});

test("selecting a ZIP auto-runs and renders the inventory in place", async ({
  page,
}) => {
  const outsideRequests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:4199"))
      outsideRequests.push(request.url());
  });

  await page.goto("/");
  await loadRelease(page);

  await expect(page.getByText("5 files", { exact: true })).toBeVisible();
  await expect(
    page.getByText("1 exact duplicate group", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("4 unique", { exact: true })).toBeVisible();
  await expect(
    page.getByText("correspondence/notice-copy.txt", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /run/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /view results/i })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /continue|next|settings|sign in/i }),
  ).toHaveCount(0);
  expect(outsideRequests).toEqual([]);
});

test("drop is an equivalent start interaction", async ({ page }) => {
  await page.goto("/");
  const base64 = releaseZip().toString("base64");
  await page.evaluate((encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (character) =>
      character.charCodeAt(0),
    );
    const transfer = new DataTransfer();
    transfer.items.add(
      new File([bytes], "dropped-public-records.zip", {
        type: "application/zip",
      }),
    );
    const target = document.querySelector("#drop-zone");
    target?.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
      }),
    );
  }, base64);
  await expect(
    page.getByRole("heading", { name: "Inventory ready" }),
  ).toBeVisible();
});

test("CSV and JSON remain optional direct downloads", async ({ page }) => {
  await page.goto("/");
  await loadRelease(page);

  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  expect((await csvDownload).suggestedFilename()).toBe(
    "synthetic-public-records-record-release-index.csv",
  );

  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  expect((await jsonDownload).suggestedFilename()).toBe(
    "synthetic-public-records-record-release-index.json",
  );
});

test("a malformed ZIP gets one friendly recovery message", async ({ page }) => {
  await page.goto("/");
  await page.locator("#zip-input").setInputFiles({
    name: "broken.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("not a zip"),
  });
  const alert = page.getByRole("alert");
  await expect(alert).toContainText(/choose another ZIP/i);
  await expect(page.locator("#zip-input")).toBeVisible();
  await page.screenshot({
    path: "proof/browser/error-recovery.png",
    fullPage: true,
  });
});

test("the finished workflow has no serious accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  await loadRelease(page);
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});

test("result proof covers phone, tablet, desktop, light, and dark", async ({
  page,
}) => {
  await page.goto("/");
  await loadRelease(page);

  const proofs = [
    { name: "phone-light", width: 390, height: 844, scheme: "light" as const },
    { name: "phone-dark", width: 390, height: 844, scheme: "dark" as const },
    {
      name: "tablet-light",
      width: 1024,
      height: 768,
      scheme: "light" as const,
    },
    { name: "tablet-dark", width: 1024, height: 768, scheme: "dark" as const },
    {
      name: "desktop-light",
      width: 1440,
      height: 1000,
      scheme: "light" as const,
    },
    {
      name: "desktop-dark",
      width: 1440,
      height: 1000,
      scheme: "dark" as const,
    },
  ];

  for (const proof of proofs) {
    await page.setViewportSize({ width: proof.width, height: proof.height });
    await page.emulateMedia({ colorScheme: proof.scheme });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: `proof/browser/${proof.name}-result.png`,
      fullPage: true,
    });
  }
});
