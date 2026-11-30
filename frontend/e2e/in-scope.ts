// The `@ui` scenarios of the web app shell (#86): the single list that selects them. Each scenario title in
// docs/specs starts with its permanent ID, and playwright-bdd puts that title into the test title, so the
// run's `grep` is built from these IDs. The specification files stay as they are; later slices extend
// the lists. LAND-06 (the hero's nearest places) is deferred (design "Hero places").

const ids = (code: string, from: number, to: number): string[] =>
    Array.from({ length: to - from + 1 }, (_, i) => `${code}-${String(from + i).padStart(2, "0")}`);

/** Every scenario this slice must build. `in-scope.test.ts` checks each exists, is `@ui` and is not `@withdrawn`. */
export const IN_SCOPE: readonly string[] = [
    ...ids("LAND", 1, 5),
    ...ids("LAND", 7, 11),
    "LAND-13",
    "LAND-18",
    "LAND-19",
    "LAND-25",
    "LAND-26",
    ...ids("HOW", 1, 14),
    ...ids("PRIV", 1, 21),
    ...ids("A11Y", 1, 9),
];

/**
 * The in-scope scenarios whose step definitions exist so far. Only these run, so the suite stays green while
 * the slice is built: each task that adds steps adds its IDs here (a subset of IN_SCOPE, checked by the test).
 */
export const IMPLEMENTED: readonly string[] = ["LAND-25"];

/** A Playwright `grep` that matches a test title containing any of the IDs as a whole word. */
export function grepFor(scenarioIds: readonly string[]): RegExp {
    return new RegExp(`\\b(?:${scenarioIds.join("|")})\\b`);
}
