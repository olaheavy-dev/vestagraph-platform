import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const THANKS =
    "Thanks. We count reports for each fact to see what needs checking. We can't reply.";

/** axe (WCAG 2.2 A and AA, contrast included) on the open topic detail, in this run's colour scheme. */
export async function checkDetail(page: Page, state: string) {
    const { violations } = await new AxeBuilder({ page })
        .include("[data-topic-detail]")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect(
        violations.map(({ id, nodes }) => ({ id, nodes: nodes.length })),
        `axe, ${state}`,
    ).toEqual([]);
}

/**
 * REPORT-30's dark twin: the link, the open choices and the answer, each checked in the project's colour scheme (light or dark). The
 * step "the dark twin shows the same states in WCAG 2.2 AA contrast" is shared with Recent postcodes' scenario, so that step calls this
 * when a topic detail is open.
 */
export async function reportDarkTwin(page: Page) {
    const detail = page.locator("[data-topic-detail]");
    const links = detail.locator(
        '[data-report-problem] button[aria-label^="Report a problem with"]',
    );
    await checkDetail(page, "the link");
    // The fact reported here, marked so the check reads only its own answer: an earlier keyboard step may already have reported
    // another fact in the same detail, whose thanks line is still showing (B2-2's make check, 8 Dec 2026).
    await links
        .nth(1)
        .evaluate((link) =>
            link.closest("[data-report-problem]")?.setAttribute("data-twin-report", ""),
        );
    const reported = detail.locator("[data-twin-report]");
    await expect(reported).toHaveCount(1);
    await links.nth(1).click();
    await checkDetail(page, "the choices");
    await reported.getByRole("button", { name: "Wrong", exact: true }).click();
    await expect(reported.getByText(THANKS)).toBeVisible();
    await checkDetail(page, "the answer");
}
