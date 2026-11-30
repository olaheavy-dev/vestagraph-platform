import { expect } from "@playwright/test";
import { checkPage } from "./support/a11y";
import { test } from "./support/fixtures";

// Every page that exists, checked once per project (light and dark, 390 and 1440 px) with checkPage: axe, target
// sizes, the skip link, sideways scroll, CSP violations and page errors. A later task that builds a page adds its
// route here (/about-the-data, /area, /use-in-chatgpt-or-claude).
// `shell: false` marks a page outside the shared shell (no skip link).
const PAGES: readonly { path: string; status: number; shell: boolean }[] = [
    { path: "/", status: 200, shell: true },
    { path: "/how-it-works", status: 200, shell: true },
    { path: "/privacy", status: 200, shell: true },
    { path: "/accessibility", status: 200, shell: true },
    { path: "/area", status: 200, shell: true },
    { path: "/about-the-data", status: 200, shell: true },
    { path: "/use-in-chatgpt-or-claude", status: 200, shell: true },
    { path: "/a-page-that-does-not-exist", status: 404, shell: false },
];

for (const { path, status, shell } of PAGES) {
    test(`${path} passes the page checks`, async ({ page, theme, width }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(status);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await checkPage(page, { theme, width, shell });
    });
}
