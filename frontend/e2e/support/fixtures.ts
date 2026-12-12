import { createBdd, test as base } from "playwright-bdd";
import { installAreaApi, type AreaApi } from "./area-api";
import { installReportApi, type ReportApi } from "./report-api";

export type Theme = "light" | "dark";
export type Width = 390 | 1440;

// The bdd projects set these (playwright.config.ts): the theme is the browser's colour scheme, the width is the
// viewport. Steps pass them to checkPage. `areaApi` routes POST /api/area-check for every test: it fails the test on a call no step
// set up (support/area-api.ts).
export const test = base.extend<{
    theme: Theme;
    width: Width;
    areaApi: AreaApi;
    reportApi: ReportApi;
}>({
    theme: ["light", { option: true }],
    width: [1440, { option: true }],
    areaApi: [
        async ({ page }, use) => {
            const { api, finish } = installAreaApi(page);
            await use(api);
            finish();
        },
        { auto: true },
    ],
    // `reportApi` routes the two Report a problem calls for every test: it fails the test on a report no step set up (support/report-api.ts).
    reportApi: [
        async ({ page }, use) => {
            const { api, finish } = installReportApi(page);
            await use(api);
            finish();
        },
        { auto: true },
    ],
});

export const { Given, When, Then } = createBdd(test);
