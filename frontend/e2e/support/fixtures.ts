import { createBdd, test as base } from "playwright-bdd";

export type Theme = "light" | "dark";
export type Width = 390 | 1440;

// The bdd projects set these (playwright.config.ts): the theme is the browser's colour scheme, the width is the
// viewport. Steps pass them to checkPage.
export const test = base.extend<{ theme: Theme; width: Width }>({
    theme: ["light", { option: true }],
    width: [1440, { option: true }],
});

export const { Given, When, Then } = createBdd(test);
