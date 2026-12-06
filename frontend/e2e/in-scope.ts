// The `@ui` scenarios of the web app shell (#86): the single list that selects them. Each scenario title in
// docs/specs starts with its permanent ID, and playwright-bdd puts that title into the test title, so the
// run's `grep` is built from these IDs. The specification files stay as they are; later slices extend
// the lists. LAND-06 (the hero's nearest places) is built (board parity, Task 4).

const ids = (code: string, from: number, to: number): string[] =>
    Array.from({ length: to - from + 1 }, (_, i) => `${code}-${String(from + i).padStart(2, "0")}`);

/** Every scenario this slice must build. `in-scope.test.ts` checks each exists, is `@ui` and is not `@withdrawn`. */
export const IN_SCOPE: readonly string[] = [
    ...ids("LAND", 1, 5),
    "LAND-06",
    ...ids("LAND", 7, 11),
    "LAND-21",
    "LAND-13",
    "LAND-18",
    "LAND-19",
    "LAND-25",
    "LAND-26",
    ...ids("LAND", 22, 24),
    ...ids("HOW", 1, 14),
    // Privacy notice: only what is live (SE-13). PRIV-07, PRIV-08, PRIV-10 to PRIV-13, PRIV-18, PRIV-20 and PRIV-21 are kept
    // for when their features open (Report a problem, a link that carries the postcode, the chat, the map).
    ...ids("PRIV", 1, 6),
    "PRIV-09",
    ...ids("PRIV", 14, 17),
    "PRIV-19",
    ...ids("PRIV", 22, 25),
    ...ids("A11Y", 1, 9),
    // Check an area, B1 (#153): the data path and the states of a check.
    "AREA-03",
    "AREA-04",
    "AREA-05",
    "AREA-06",
    "AREA-08",
    "AREA-15",
    "AREA-19",
    "AREA-30",
    "AREA-52",
    "SHARE-06",
    "SHARE-07",
    ...ids("RECENT", 1, 14),
    "DISP-01",
    "DISP-03",
    "DISP-05",
    "DISP-06",
    // Check an area, B2 (#153): the result layout and Share. AREA-18 stays out: Google's documented URLs offer no satellite view for a
    // postcode without coordinates (design, agent's call 9), so there is no "Satellite view ↗" link to test.
    "AREA-07",
    "AREA-10",
    "AREA-11",
    "AREA-13",
    "AREA-14",
    "AREA-21",
    "AREA-24",
    "AREA-26",
    "AREA-27",
    "AREA-31",
    "AREA-34",
    "AREA-39",
    "AREA-40",
    "AREA-41",
    "AREA-47",
    "GLANCE-08",
    "GLANCE-09",
    "GLANCE-10",
    "SHARE-01",
    "SHARE-02",
    "SHARE-03",
    "SHARE-04",
    "SHARE-05",
    "DISP-02",
    "DISP-04",
    "TOPIC-12",
    "TOPIC-35",
    "TOPIC-36",
    "TOPIC-37",
    "TOPIC-38",
    "TOPIC-39",
    "TOPIC-41",
    // About the data (D3): ABOUT-01 to ABOUT-09 cover the page; AREA-25 and AREA-49 stay out (they never run, and AREA-25 cannot pass as written).
    ...ids("ABOUT", 1, 9),
];

/**
 * The in-scope scenarios whose step definitions exist so far. Only these run, so the suite stays green while
 * the slice is built: each task that adds steps adds its IDs here (a subset of IN_SCOPE, checked by the test).
 */
export const IMPLEMENTED: readonly string[] = [
    "LAND-01",
    "LAND-02",
    "LAND-03",
    "LAND-04",
    "LAND-05",
    "LAND-06",
    "LAND-07",
    "LAND-11",
    "LAND-21",
    "LAND-08",
    "LAND-09",
    "LAND-10",
    "LAND-13",
    "LAND-18",
    "LAND-19",
    "LAND-25",
    "LAND-26",
    ...ids("LAND", 22, 24),
    ...ids("HOW", 1, 14),
    // Privacy notice: only what is live (SE-13). PRIV-07, PRIV-08, PRIV-10 to PRIV-13, PRIV-18, PRIV-20 and PRIV-21 are kept
    // for when their features open (Report a problem, a link that carries the postcode, the chat, the map).
    ...ids("PRIV", 1, 6),
    "PRIV-09",
    ...ids("PRIV", 14, 17),
    "PRIV-19",
    ...ids("PRIV", 22, 25),
    ...ids("A11Y", 1, 9),
    "AREA-03",
    "AREA-04",
    "AREA-05",
    "AREA-06",
    "AREA-08",
    "AREA-15",
    "AREA-19",
    "AREA-30",
    "AREA-52",
    "SHARE-06",
    "SHARE-07",
    ...ids("RECENT", 1, 14),
    "DISP-01",
    "DISP-03",
    "DISP-05",
    "DISP-06",
    "AREA-07",
    "AREA-10",
    "AREA-11",
    "AREA-13",
    "AREA-14",
    "AREA-21",
    "AREA-24",
    "AREA-26",
    "AREA-27",
    "AREA-31",
    "AREA-34",
    "AREA-39",
    "AREA-40",
    "AREA-41",
    "AREA-47",
    "GLANCE-08",
    "GLANCE-09",
    "GLANCE-10",
    "SHARE-01",
    "SHARE-02",
    "SHARE-03",
    "SHARE-04",
    "SHARE-05",
    "DISP-02",
    "DISP-04",
    "TOPIC-12",
    "TOPIC-35",
    "TOPIC-36",
    "TOPIC-37",
    "TOPIC-38",
    "TOPIC-39",
    "TOPIC-41",
    ...ids("ABOUT", 1, 9),
];

/**
 * The titles of the features, as playwright-bdd puts them in a test's full title just before the scenario's
 * own title (checked against the feature files by in-scope.test.ts).
 */
export const FEATURE_TITLES: readonly string[] = [
    "Landing",
    "How it works, Privacy and Accessibility (the pilot's three public pages)",
    // Check an area (#153): later pull requests add scenario IDs, not titles.
    "Check an area",
    "At a glance (the first thing on an area result)",
    "Topic sheet and panel (one topic of an area result, opened from its row)",
    "Share a link and Recent postcodes (on an area result, compare and the landing)",
    "Display settings (theme and text size on the area check)",
    "About the data (batch 1: the sample data's sources)",
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A Playwright `grep` that selects a scenario by the ID its title starts with. The ID must come straight after
 * its feature's title, so a title that only mentions another ID (PRIV-02's mentions PRIV-19) is not selected.
 */
export function grepFor(scenarioIds: readonly string[]): RegExp {
    const features = FEATURE_TITLES.map(escape).join("|");
    return new RegExp(`(?:${features})\\s(?:\u203a\\s)?(?:${scenarioIds.join("|")})\\s`);
}
