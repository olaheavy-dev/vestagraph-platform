import { expect, type Page } from "@playwright/test";

/**
 * Opens a Privacy notice section's closed row, as a reader does before reading it: sections 03 to 09 of the Layered Privacy Notice are
 * <details> rows, closed by default (#605), and a closed row's body is not rendered, so its words are not in innerText. A section with
 * no row (the cards, and every other page's sections) is left alone.
 */
export async function openSection(page: Page, name: string) {
    const details = page.getByRole("region", { name, exact: true }).locator("details");
    if ((await details.count()) === 0) return;
    if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open)))
        await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
}

/** Opens every closed row on the Privacy notice, so a check that reads or tabs through the whole page covers sections 03 to 09 too. */
export async function openAllRows(page: Page) {
    const closed = page.locator("main details:not([open]) > summary");
    while ((await closed.count()) > 0) await closed.first().click();
    await expect(page.locator("main details:not([open])")).toHaveCount(0);
}
