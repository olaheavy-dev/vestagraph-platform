import { expect, type Page } from "@playwright/test";
import { checkPage } from "./support/a11y";
import { checkDetail } from "./support/report-checks";
import type { AreaApi, FoundAnswer } from "./support/area-api";
import { sampleAnswer } from "../src/lib/area/sample-answers";
import { test } from "./support/fixtures";

// Every page that exists, checked once per project (light and dark, 390 and 1440 px) with checkPage: axe, target
// sizes, the skip link, sideways scroll, CSP violations and page errors. A later task that builds a page adds its
// route here (/about-the-data, /area and /use-in-chatgpt-or-claude are built).
// `shell: false` would mark a page outside the shared shell (no skip link); the 404 page sits inside it too.
const PAGES: readonly { path: string; status: number; shell: boolean }[] = [
    { path: "/", status: 200, shell: true },
    { path: "/how-it-works", status: 200, shell: true },
    { path: "/privacy", status: 200, shell: true },
    { path: "/area", status: 200, shell: true },
    // The result of the sample postcode (B2): axe, contrast and the 44 px targets run on the real layout; no request is made. A found result
    // takes focus on its postcode heading (B1, so a keyboard user is not left on a control that went away), so the first Tab does not reach
    // the skip link: `shell: false` skips that one step, and only that.
    { path: "/area#sample", status: 200, shell: false },
    // An open topic (B3): the sheet (390 px) or the panel (1440 px) with a failed flood lookup, axe, contrast and the 44 px targets included.
    // Focus starts inside it, so the first Tab does not reach the skip link either.
    { path: "/area#postcode=NB7%201RR&topic=flood", status: 200, shell: false },
    // A sheet with no link in it (crime): its scrolling part must be reachable by keyboard (axe: scrollable-region-focusable).
    { path: "/area#postcode=NB1%204XY&topic=crime", status: 200, shell: false },
    { path: "/about-the-data", status: 200, shell: true },
    { path: "/use-in-chatgpt-or-claude", status: 200, shell: true },
    // The chat moves focus to its consent card's heading on arrival (WCHAT-162), so the first Tab after it does not reach the skip
    // link: `shell: false` skips that one step. The skip link is still the page's first element (ChatWorkspace.test.tsx).
    { path: "/chat", status: 200, shell: false },
    { path: "/energy-certificate", status: 200, shell: true },
    { path: "/a-page-that-does-not-exist", status: 404, shell: true },
];

for (const { path, status, shell } of PAGES) {
    test(`${path} passes the page checks`, async ({ page, theme, width }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(status);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await checkPage(page, { theme, width, shell });
    });
}

// Recent postcodes with the setting on and a list (RECENT-13, the dark twin): the landing passes the page checks with the panel's list shown.
test("/ with Recent postcodes on and a list passes the page checks", async ({
    page,
    theme,
    width,
}) => {
    // About 20 s of its 30 s limit when the machine is quiet (it measures every control on the landing); under load it ran out once
    // (B2-6's make check, 9 Dec 2026). test.slow() triples the limit; the checks are unchanged.
    test.slow();
    await page.addInitScript(() => {
        if (window.localStorage.getItem("vestagraph.recent-postcodes") !== null) return;
        const today = new Date();
        const pad = (n: number) => String(n).padStart(2, "0");
        const addedOn = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
        window.localStorage.setItem(
            "vestagraph.recent-postcodes",
            JSON.stringify({
                version: 1,
                entries: ["NB7 1RR", "NB1 4XY"].map((postcode) => ({ postcode, addedOn })),
            }),
        );
    });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Open the result for NB7 1RR" })).toBeVisible();
    await checkPage(page, { theme, width, shell: true });
});

// Report a problem with its choices open (REPORT-12, REPORT-30): axe on the open topic, and each choice at least 44 px tall. checkPage reloads the
// page, which would close the choices, so this checks the open state itself.
test("/area with Report a problem's choices open passes axe and the 44 px targets", async ({
    page,
}) => {
    await page.goto("/area#postcode=NB1%204XY&topic=getting-around");
    const detail = page.locator("[data-topic-detail]");
    await expect(detail).toBeVisible();
    await detail
        .locator('[data-report-problem] button[aria-label^="Report a problem with"]')
        .first()
        .click();
    const choices = detail.locator('[data-report-problem] [role="group"] button');
    await expect(choices).toHaveCount(4);
    for (let index = 0; index < 4; index += 1) {
        const box = await choices.nth(index).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await checkDetail(page, "the choices");
});

// S-2: the landing's content is on the 1200 px rail (FE-120, 14 Dec 2026; it was 1152 px); an inner page was a centred 720 px
// column (h1 at x = 408 at 1440, 16 px on a phone), and since FE-122 (14 Dec 2026) no page uses it. The header's brand link is
// named "Vestagraph home" (founder, 30 Nov 2026).
test("the brand link is named Vestagraph home on every page", async ({ page }) => {
    for (const { path } of PAGES) {
        await page.goto(path);
        await expect(
            page.getByRole("banner").getByRole("link", { name: "Vestagraph home" }),
            path,
        ).toHaveAttribute("href", "/");
    }
});

// 14 Dec 2026 (FE-120): the landing's content is on the shared 1200 px rail (1120 px of content from 1200 px wide, 20 px sides
// on a phone); it was 1152 px with 16 px sides.
test("the landing's content box is on the 1200 px rail and centred", async ({ page, width }) => {
    await page.goto("/");
    const boxes = await page.locator("main [data-container=landing]").evaluateAll((els) =>
        els.map((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            const left = r.left + parseFloat(cs.paddingLeft);
            const right = r.right - parseFloat(cs.paddingRight);
            return { left, width: right - left, viewport: document.documentElement.clientWidth };
        }),
    );
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
        if (width === 1440) {
            expect(box.width).toBe(1120);
            expect(box.left).toBe((box.viewport - 1120) / 2);
        } else {
            expect(box.left).toBe(20);
            expect(box.width).toBe(box.viewport - 40);
        }
    }
});

// About the data has its own 1200 px rail since the Option 1 design (#590): 20 px gutters on a phone, box centred at 1440 px (h1 at 160 px).
const OWN_RAIL: Record<string, { phone: number; desktop: number }> = {
    "/about-the-data": { phone: 20, desktop: 160 },
    // The Use in ChatGPT or Claude page (#603) sits on the same 1200 px rail.
    "/use-in-chatgpt-or-claude": { phone: 20, desktop: 160 },
    // Check an energy certificate (#595): the Forest Atlas header on the shared 1200 px rail.
    "/energy-certificate": { phone: 20, desktop: 160 },
    // The Privacy notice too since the Layered Privacy Notice design (#605); parity/privacy.spec.ts checks its rail and bands.
    "/privacy": { phone: 20, desktop: 160 },
    // The landing's content joined the same rail on 14 Dec 2026 (FE-120).
    "/": { phone: 20, desktop: 160 },
    // The 404 page (#608): the Forest Atlas header on the shared 1200 px rail.
    "/a-page-that-does-not-exist": { phone: 20, desktop: 160 },
    // Check an area's form view and state cards moved from the 720 px column to the rail on 14 Dec 2026 (FE-122).
    "/area": { phone: 20, desktop: 160 },
};
// A found area result (#585) draws its postcode h1 on the full-width Forest Atlas header, on the shared 1200 px rail (20 px on a phone,
// 160 px at 1440), and the form and the state cards of /area are on the same rail since FE-122 (14 Dec 2026). The page first draws the form's
// "Check an area" h1 for a moment and swaps it for the postcode h1 when the answer is in, so a measurement waits for the postcode heading.
const isResultPath = (path: string) => path.startsWith("/area#");
// Every page measured here is on a rail since FE-122 (14 Dec 2026): a page with no entry fails, rather than being checked against the
// retired 720 px column.
const ownRail = (path: string) => {
    const rail = isResultPath(path) ? { phone: 20, desktop: 160 } : OWN_RAIL[path];
    if (!rail) throw new Error(`${path} has no rail entry in OWN_RAIL (pages.spec.ts)`);
    return rail;
};
const pageHeading = async (page: Page, path: string) => {
    const heading = page.getByRole("heading", {
        level: 1,
        ...(isResultPath(path) ? { name: /^NB\d \d[A-Z]{2}$/ } : {}),
    });
    await expect(heading).toBeVisible();
    return heading.boundingBox();
};

// How it works has the shared 1200 px rail (20 px gutter on a phone, 160 px at 1440), checked in parity/how-it-works.spec.ts (#593).
// The chat is a full-width workspace with a visually hidden h1, checked in parity/chat.spec.ts (#600).
const COLUMN_PAGES = PAGES.filter((p) => p.path !== "/how-it-works" && p.path !== "/chat");
for (const { path } of COLUMN_PAGES.filter((p) => p.path !== "/")) {
    test(`${path} sits on the centred 1200 px rail`, async ({ page, width }) => {
        await page.goto(path);
        const heading = await pageHeading(page, path);
        const own = ownRail(path);
        expect(heading?.x).toBe(width === 1440 ? own.desktop : own.phone);
    });
}

// Phone gutter (tokens.css --space-6, "phone page gutter"): at 390 px the page's content starts 16 px from the left edge
// and the data-source cards sit in one column. Tailwind's `sm:` starts at 375 px (globals.css), so the wider gutter and
// the two-column grid start at `md:` (768 px).
test.describe("at 390 px", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    for (const { path } of COLUMN_PAGES) {
        test(`${path} keeps the ${ownRail(path).phone} px phone gutter`, async ({ page }) => {
            await page.goto(path);
            const heading = await pageHeading(page, path);
            expect(heading?.x).toBe(ownRail(path).phone);
        });
    }

    test("the sources ledger is one column", async ({ page }) => {
        await page.goto("/");
        const cards = await page
            .locator("#data-from")
            .locator("xpath=ancestor::section")
            .getByRole("listitem")
            .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
        expect(cards.length).toBeGreaterThan(1);
        expect(new Set(cards).size).toBe(1);
        expect(cards[0]).toBe(20); // the 1200 px rail's phone side (FE-120; 16 before 14 Dec 2026)
    });
});

// Real-data shapes (F1b, FE-110): an answer shaped like the database path's, with the crime note (DA-42), a recorded council-rent record
// whose caption holds no figure (TOPIC-34) and a connectivity score. The answer is the sample's own records under another postcode, with the note and the rent caption set;
// the figures are the sample's, none is typed here.
async function openRealShapes(page: Page, areaApi: AreaApi, topic: string) {
    const answer = sampleAnswer("NB1 4XY");
    if (answer?.state !== "found") throw new Error("NB1 4XY is not found");
    const real = structuredClone(answer);
    real.postcode = "NB2 2AA";
    real.result.postcode = "NB2 2AA";
    for (const record of real.records) {
        record.postcode = "NB2 2AA";
        if (record.topic === "crime") record.note = CRIME_NOTE;
    }
    real.result.councilRent = {
        councilCode: null,
        kind: "missing",
        values: { topic: "rent", pattern: "missing", reason: "not-known" },
    };
    areaApi.answer(200, real as unknown as FoundAnswer);
    await page.goto(`/area#postcode=NB2%202AA&topic=${topic}`);
    const detail = page.locator("[data-topic-detail]");
    await expect(detail).toBeVisible();
    return detail;
}
const CRIME_NOTE =
    "This police force publishes some crimes without a location, so this count may be lower than the real figure.";

test("the crime topic draws the note with the count and passes axe", async ({ page, areaApi }) => {
    const detail = await openRealShapes(page, areaApi, "crime");
    await expect(detail.getByText(CRIME_NOTE).first()).toBeVisible();
    await checkDetail(page, "the crime note");
});

test("the rent line says Not known when the caption has no figure, and passes axe", async ({
    page,
    areaApi,
}) => {
    const detail = await openRealShapes(page, areaApi, "housing-affordability");
    await expect(
        detail.getByText("Council-wide average private rent: Not known").first(),
    ).toBeVisible();
    await expect(detail.getByRole("region", { name: /Average private rent/ })).toContainText(
        "Council-wide average private rent: Not known",
    );
    await expect(detail).not.toContainText("£0");
    await checkDetail(page, "the rent line");
});
