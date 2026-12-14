// The format check of an energy certificate number (ENERGY-04 to ENERGY-08): 20 digits once spaces and dashes are taken out. It runs
// in the browser before any lookup and again on the server (the form also works without JavaScript, ENERGY-58).

/** The number written in five groups of four ("0000-0000-0000-0000-0001"), or null when it is not 20 digits after removing spaces and dashes. */
export function normaliseNumber(input: string): string | null {
    const digits = input.replace(/[\s-]/g, "");
    if (!/^\d{20}$/.test(digits)) return null;
    return digits.match(/\d{4}/g)!.join("-");
}

/** The inline error under the field (approved wording, 19 Nov 2026). */
export const FORMAT_ERROR = "A certificate number has 20 digits. Check the number and try again.";
