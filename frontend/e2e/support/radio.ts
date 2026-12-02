import type { Locator, Page } from "@playwright/test";

/**
 * The visible box of a radio option in the Display controls. React Aria's `Radio` is a `<label>` around a visually hidden `<input>`,
 * so a person (and a test) clicks the label; the `role="radio"` input is for focus and the checked state.
 */
export const radioBox = (scope: Page | Locator, name: string): Locator =>
    scope.locator("label", { has: scope.getByRole("radio", { name, exact: true }) });
