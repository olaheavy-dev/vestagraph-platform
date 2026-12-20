// The `@ui` scenarios of the web app shell (#86): the single list that selects them. Each scenario title in
// docs/specs starts with its permanent ID, and playwright-bdd puts that title into the test title, so the
// run's `grep` is built from these IDs. The specification files stay as they are; later slices extend
// the lists. LAND-06 (the hero's nearest places) is built (board parity, Task 4).

const ids = (code: string, from: number, to: number): string[] =>
    Array.from({ length: to - from + 1 }, (_, i) => `${code}-${String(from + i).padStart(2, "0")}`);

const ENERGY: readonly string[] = [
    ...ids("ENERGY", 2, 9),
    ...ids("ENERGY", 11, 16),
    "ENERGY-18",
    "ENERGY-19",
    "ENERGY-22",
    "ENERGY-23",
    "ENERGY-25",
    "ENERGY-27",
    "ENERGY-29",
    ...ids("ENERGY", 31, 34),
    "ENERGY-36",
    "ENERGY-37",
    "ENERGY-39",
    "ENERGY-41",
    "ENERGY-42",
    "ENERGY-45",
    ...ids("ENERGY", 49, 52),
    "ENERGY-56",
    "ENERGY-57",
    "ENERGY-58",
    "ENERGY-61",
];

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
    // The v2 landing's new states (batch 4, #581): the empty search and the town search in development (LAND-32, the print step's mark, is withdrawn: step 3 is hidden until printing is built, 0071).
    ...ids("LAND", 30, 31),
    ...ids("HOW", 1, 14),
    // Privacy notice: only what is live (SE-13). PRIV-11 to PRIV-13, PRIV-18, PRIV-20 and PRIV-21 are kept
    // for when their features open (the chat, the map). PRIV-07 and PRIV-08 (Report a problem) came back on 8 Dec 2026.
    ...ids("PRIV", 1, 10),
    ...ids("PRIV", 14, 17),
    "PRIV-19",
    ...ids("PRIV", 22, 25),
    // Check an area, B1 (#153): the data path and the states of a check.
    "AREA-03",
    "AREA-04",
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
    // Check an area reads real data, F1 (batch 3): the answer states and fields R1 added. AREA-05 is withdrawn (AREA-57 replaces it).
    // Left out until City Explorer has a page to link to (FE-105: the result shows no City Explorer link yet): AREA-58 and TOPIC-33 (their
    // "About <council> →" and "See <council> in City Explorer →" links) and AREA-32 (its "What England-only means" link has no target, parked).
    // AREA-55 (Crown dependency) is on since R5b: the API names the place (FE-109, founder 12 Dec 2026: "API names the place (Recommended)");
    // the links wait for their pages (FE-109: "Leave out until pages exist (Recommended)").
    // The parts that exist are covered by Vitest (ResultHeader, AreaResult, view and topic-detail tests).
    "AREA-54",
    "AREA-55",
    "AREA-56",
    "AREA-57",
    // OpenStreetMap places on a real postcode, batch 7 7D (#133, DA-51): steps/area-osm-places.steps.ts, with a mocked real answer.
    ...ids("AREA", 59, 65),
    "AREA-28",
    "AREA-35",
    "TOPIC-09",
    "TOPIC-34",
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
    // Check an area, B3 (#153): each topic's sheet or panel. The scenarios that assert a map (TOPIC-01, TOPIC-03, TOPIC-14) and those that
    // wait on the answer or on other tickets stay out (the design's "Scenario coverage"). TOPIC-27's stamp line names FE-107's label
    // (changed 17 Dec 2026, #636), and its step reads that label from the record.
    "GLANCE-07",
    "TOPIC-02",
    "TOPIC-04",
    "TOPIC-06",
    "TOPIC-07",
    "TOPIC-08",
    "TOPIC-10",
    "TOPIC-13",
    "TOPIC-15",
    "TOPIC-16",
    "TOPIC-17",
    "TOPIC-18",
    "TOPIC-19",
    "TOPIC-21",
    "TOPIC-22",
    "TOPIC-23",
    "TOPIC-24",
    "TOPIC-25",
    "TOPIC-27",
    "TOPIC-28",
    "TOPIC-31",
    "TOPIC-44",
    "TOPIC-46",
    "TOPIC-48",
    "TOPIC-50",
    "TOPIC-52",
    "TOPIC-54",
    // About the data (D3): ABOUT-01 to ABOUT-11 cover the page; AREA-25 and AREA-49 stay out (they never run, and AREA-25 cannot pass as written).
    ...ids("ABOUT", 1, 11),
    // Landing extras, C2 (Report a problem, #484): REPORT-02 to REPORT-05 and REPORT-07 to REPORT-09 are other screens (compare, City Explorer,
    // the chat, the energy certificate page); REPORT-10 and REPORT-21 to REPORT-28 are data scenarios that pytest-bdd runs; the rest are here.
    "REPORT-01",
    "REPORT-06",
    ...ids("REPORT", 11, 20),
    "REPORT-29",
    "REPORT-30",
    "REPORT-31",
    // Check an energy certificate (#595). Left out until their parts exist: ENERGY-38 (from the area result's row), ENERGY-40 (server log
    // audit), ENERGY-44 (About the data's register entry, ABOUT-07 keeps it out for now), ENERGY-46 and ENERGY-47 (the printout's sources
    // page), ENERGY-48 (display settings), ENERGY-53 to ENERGY-55 and ENERGY-59 (the real register adapter and its limit) and ENERGY-60
    // (the privacy notice's entry, PRIV-12, waits for the register to be live). ENERGY-43 waits too: its strip line is held back until the
    // register is connected (FE-115); the strip's links and the hidden lines are covered by EnergyLookup.test.tsx and the parity spec.
    ...ENERGY,
    // The chat page (#600): only what runs without the chat's server, which is not built (decisions 0063, 0064), so the page opens on
    // "Chat unavailable right now". The other @ui scenarios need the server and its fake AI provider; the page's side of them is
    // covered by Vitest with a stand-in service. WCHAT-162 and WCHAT-164 run again, with a connected service, when the server task
    // lands (they were dropped on 13 Dec 2026, review round 1 of #600, because there is no consent card to test without a server).
    "WCHAT-118",
    // Use in ChatGPT or Claude (#603, batch 4). Left out: HOWTO-29 and HOWTO-30 (the links from an area result and from City Explorer, which
    // wait for their pages, FE-109), HOWTO-32 to HOWTO-34 (the landing section; the specification keeps them out of the e2e run, and
    // LAND-* cover the section) and HOWTO-39 (@mcp, the widget in an assistant). HOWTO-36 (the header's "Check an area" and the phone
    // Menu) joined on 14 Dec 2026 (FE-123); it was left out while the header had no "Check an area" link (#609).
    ...ids("HOWTO", 1, 28),
    "HOWTO-31",
    "HOWTO-35",
    "HOWTO-36",
    "HOWTO-37",
    "HOWTO-38",
    "HOWTO-40",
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
    ...ids("LAND", 30, 31),
    ...ids("HOW", 1, 14),
    // Privacy notice: only what is live (SE-13). PRIV-11 to PRIV-13, PRIV-18, PRIV-20 and PRIV-21 are kept
    // for when their features open (the chat, the map). PRIV-07 and PRIV-08 (Report a problem) came back on 8 Dec 2026.
    ...ids("PRIV", 1, 10),
    ...ids("PRIV", 14, 17),
    "PRIV-19",
    ...ids("PRIV", 22, 25),
    "AREA-03",
    "AREA-04",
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
    "AREA-54",
    "AREA-55",
    "AREA-56",
    "AREA-57",
    // OpenStreetMap places on a real postcode, batch 7 7D (#133, DA-51): steps/area-osm-places.steps.ts, with a mocked real answer.
    ...ids("AREA", 59, 65),
    "AREA-28",
    "AREA-35",
    "TOPIC-09",
    "TOPIC-34",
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
    "GLANCE-07",
    "TOPIC-02",
    "TOPIC-04",
    "TOPIC-06",
    "TOPIC-07",
    "TOPIC-08",
    "TOPIC-10",
    "TOPIC-13",
    "TOPIC-15",
    "TOPIC-16",
    "TOPIC-17",
    "TOPIC-18",
    "TOPIC-19",
    "TOPIC-21",
    "TOPIC-22",
    "TOPIC-23",
    "TOPIC-24",
    "TOPIC-25",
    "TOPIC-27",
    "TOPIC-28",
    "TOPIC-31",
    "TOPIC-44",
    "TOPIC-46",
    "TOPIC-48",
    "TOPIC-50",
    "TOPIC-52",
    "TOPIC-54",
    ...ids("ABOUT", 1, 11),
    "REPORT-01",
    "REPORT-06",
    ...ids("REPORT", 11, 20),
    "REPORT-29",
    "REPORT-30",
    "REPORT-31",
    // Check an energy certificate (#595). Left out until their parts exist: ENERGY-38 (from the area result's row), ENERGY-40 (server log
    // audit), ENERGY-44 (About the data's register entry, ABOUT-07 keeps it out for now), ENERGY-46 and ENERGY-47 (the printout's sources
    // page), ENERGY-48 (display settings), ENERGY-53 to ENERGY-55 and ENERGY-59 (the real register adapter and its limit) and ENERGY-60
    // (the privacy notice's entry, PRIV-12, waits for the register to be live). ENERGY-43 waits too: its strip line is held back until the
    // register is connected (FE-115); the strip's links and the hidden lines are covered by EnergyLookup.test.tsx and the parity spec.
    ...ENERGY,
    // The chat page (#600): only what runs without the chat's server, which is not built (decisions 0063, 0064), so the page opens on
    // "Chat unavailable right now". The other @ui scenarios need the server and its fake AI provider; the page's side of them is
    // covered by Vitest with a stand-in service. WCHAT-162 and WCHAT-164 run again, with a connected service, when the server task
    // lands (they were dropped on 13 Dec 2026, review round 1 of #600, because there is no consent card to test without a server).
    "WCHAT-118",
    // Use in ChatGPT or Claude (#603, batch 4). Left out: HOWTO-29 and HOWTO-30 (the links from an area result and from City Explorer, which
    // wait for their pages, FE-109), HOWTO-32 to HOWTO-34 (the landing section; the specification keeps them out of the e2e run, and
    // LAND-* cover the section) and HOWTO-39 (@mcp, the widget in an assistant). HOWTO-36 (the header's "Check an area" and the phone
    // Menu) joined on 14 Dec 2026 (FE-123); it was left out while the header had no "Check an area" link (#609).
    ...ids("HOWTO", 1, 28),
    "HOWTO-31",
    "HOWTO-35",
    "HOWTO-36",
    "HOWTO-37",
    "HOWTO-38",
    "HOWTO-40",
];

/**
 * The titles of the features, as playwright-bdd puts them in a test's full title just before the scenario's
 * own title (checked against the feature files by in-scope.test.ts).
 */
export const FEATURE_TITLES: readonly string[] = [
    "Landing",
    "How it works and Privacy (the pilot's two public pages)",
    // Check an area (#153): later pull requests add scenario IDs, not titles.
    "Check an area",
    "At a glance (the first thing on an area result)",
    "Topic sheet and panel (one topic of an area result, opened from its row)",
    "Share a link and Recent postcodes (on an area result, compare and the landing)",
    "Display settings (theme and text size on the area check)",
    "About the data (batch 1: the sample data's sources)",
    "Report a problem with this fact (a reason, counted per fact per day, never a person)",
    "Check an energy certificate (one home's certificate, looked up by its number)",
    "The chat (the pilot's anonymous chat: its own page, one tap of consent, then the area and council tools)",
    "Use in ChatGPT or Claude (the pilot's how-to page and its landing section)",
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
