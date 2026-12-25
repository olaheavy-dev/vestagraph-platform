import { fireEvent, render, screen, within } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import { sampleAnswer } from "@/lib/area/sample-answers";
import type { Found, TopicRegistry } from "@/lib/area/types";
import { resultView } from "@/lib/area/view";
import { everySourceFailed } from "../../../e2e/support/every-source-failed";
import { AreaResult } from "./AreaResult";

const registry = pilotTopics as unknown as TopicRegistry;

function foundAnswer(postcode: string): Found {
    const answer = sampleAnswer(postcode);
    if (answer?.state !== "found") throw new Error(`${postcode} is not found`);
    return answer;
}
// The topic rows only (each row also holds lists of its own, so a plain "listitem" query would count them too), across the four chapters.
const topicRows = () =>
    Array.from(
        screen.getByRole("region", { name: "Topics" }).querySelectorAll("li[id^='topic-']"),
    ) as HTMLElement[];
// The review's chapter order (docs/reviews/2026-12-12-area-page-review.md, "4 Atlas Chapters"; chapters.test.ts).
const CHAPTER_ORDER = [
    "getting-around",
    "everyday-places",
    "schools",
    "family-view",
    "places-of-worship",
    "transport-connectivity",
    "flood",
    "crime",
    "planning-nearby",
    "radon",
    "sold-nearby",
    "council-tax-by-band",
    "housing-affordability",
    "broadband",
    "deprivation",
];
const nameOf = (key: string) => registry.topics.find((topic) => topic.key === key)?.name;

// No sample topic is not covered since green space left (DA-58), so these copy NB7 1RR's answer and make radon not covered: its one
// record becomes a not-covered gap and the answer's outcome for the topic says so (the count leaves it out, so Not known is 2 of 13).
function radonNotCovered(answer: Found): Found {
    const copy = structuredClone(answer);
    copy.result.topics = copy.result.topics.map((topic) =>
        topic.key === "radon" ? { ...topic, outcome: "not-covered" } : topic,
    );
    copy.result.glance = { ...copy.result.glance, notKnown: 2, coverageTotal: 13 };
    copy.records = copy.records.map((record) =>
        record.id === "NB7-1RR-AREA-RADON-1"
            ? {
                  ...record,
                  status: "not-covered",
                  label: "Radon not covered for this area (synthetic test)",
              }
            : record,
    ) as Found["records"];
    return copy;
}

function draw(answer: Found, options: { phone?: boolean; sample?: boolean } = {}) {
    // useIsPhone reads (min-width: 48rem): a stub that never matches is a phone, none at all is a desktop.
    if (options.phone) {
        window.matchMedia = ((query: string) => ({
            matches: false,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        })) as unknown as typeof window.matchMedia;
    } else {
        // @ts-expect-error jsdom has no matchMedia: the desktop layout
        delete window.matchMedia;
    }
    const view = resultView(answer, registry, {
        sample: options.sample ?? true,
        placeName: "Northbridge (synthetic)",
    });
    return render(<AreaResult view={view} nation="england" />);
}

describe("AreaResult: At a glance", () => {
    afterEach(() => {
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
    });

    it("keeps the name and stamp of a Not known slot whose record exists, and gives no reason (review P3-2)", () => {
        const view = resultView(foundAnswer("NB1 4XY"), registry, {
            sample: true,
            placeName: "Northbridge (synthetic)",
        });
        const source = view.glance.figures.find((figure) => figure.stamp !== null)!;
        const figure = {
            ...source,
            slot: "bus-stop" as const,
            recordId: "record-1",
            name: "Test Road stop",
            display: null,
            walking: null,
        };
        view.glance.figures = [figure];
        // @ts-expect-error jsdom has no matchMedia: the desktop layout
        delete window.matchMedia;
        render(<AreaResult view={view} nation="england" />);
        const card = document.querySelector("[data-glance-slot='bus-stop']") as HTMLElement;
        expect(within(card).getByText("Not known")).toBeInTheDocument();
        expect(within(card).getByText("Test Road stop")).toBeInTheDocument();
        expect(card.textContent).toContain(source.stamp!.name);
        expect(card.textContent).not.toContain("No record of one in this answer");
    });

    it("quotes NB7 1RR's counts and coverage line from the answer, on desktop (AREA-40)", () => {
        draw(foundAnswer("NB7 1RR"));
        const glance = screen.getByRole("region", { name: "At a glance" });
        expect(within(glance).getByRole("button", { name: /11 found/ })).toBeInTheDocument();
        expect(
            within(glance).getByRole("button", { name: /Not known: 3 topics/ }),
        ).toBeInTheDocument();
        expect(
            within(glance).getByRole("button", { name: /Questions to ask: 9/ }),
        ).toBeInTheDocument();
        expect(glance).toHaveTextContent(
            "11 of 14 topics returned facts. Topics we don't cover yet are listed at the end, with official links.",
        );
        // "Things to check in person" shows no count (FE-41).
        expect(
            within(glance).getByRole("button", { name: /Things to check in person/ }),
        ).toBeInTheDocument();
    });

    it("says None to list for a zero count and gives it no link (GLANCE-10)", () => {
        draw(foundAnswer("NB1 4XY"));
        const glance = screen.getByRole("region", { name: "At a glance" });
        expect(glance).toHaveTextContent("Not known: 0 topics. None to list");
        expect(within(glance).queryByRole("button", { name: /Not known/ })).toBeNull();
        expect(within(glance).queryByRole("link", { name: /Not known/ })).toBeNull();
    });

    it("says None to list for a zero count on a phone too, with no link", () => {
        draw(foundAnswer("NB1 4XY"), { phone: true });
        const glance = screen.getByRole("region", { name: "At a glance" });
        expect(glance).toHaveTextContent("None to list");
        expect(
            within(glance)
                .getAllByRole("button")
                .map((b) => b.textContent),
        ).toEqual(["See them →", "See them →", "Things to check in person →"]);
    });

    it("shows the four desktop figures with name, level and source stamp from the records (AREA-39)", () => {
        draw(foundAnswer("NB1 4XY"));
        const glance = screen.getByRole("region", { name: "At a glance" });
        const items = within(glance).getAllByRole("listitem");
        expect(items).toHaveLength(4);
        // The walking time is the engine's, quoted where the answer holds one (area-result.json: 2, 12, 9 and 7 minutes).
        expect(items[0]).toHaveTextContent(
            "Nearest bus stop120 m2 min walkMill Court bus stopFrom the postcode centreSynthetic sample, shaped like the NaPTAN stop data",
        );
        expect(items[1]).toHaveTextContent("900 m12 min walk");
        expect(items[2]).toHaveTextContent("650 m9 min walkMill Lane medical centre");
        expect(items[3]).toHaveTextContent("450 m7 min walkMillbrook Primary School");
        // A source stamp is the sample's own label with its icon, and no link (FE-107).
        expect(within(items[0] as HTMLElement).queryByRole("link")).toBeNull();
    });

    it("says Not known for a slot with no record, never a zero", () => {
        draw(foundAnswer("NB7 1RR"));
        const items = within(screen.getByRole("region", { name: "At a glance" })).getAllByRole(
            "listitem",
        );
        expect(items[1]).toHaveTextContent("Railway stationNot known");
        expect(items[1]?.textContent).not.toMatch(/\b0\b/);
        // A dashed gap card with its reason, never a blank (v3 review, P2).
        const gap = items[1]?.querySelector("[data-gap-slot]");
        expect(gap?.className).toMatch(/atlas-gap/);
        expect(gap).toHaveTextContent("Not the same as none nearby.");
    });
});

describe("AreaResult: the lists a count opens", () => {
    afterEach(() => {
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
    });

    it("shows the registry's reviewed list per counted topic, without the Family view (GLANCE-08)", () => {
        draw(foundAnswer("NB1 4XY"));
        fireEvent.click(screen.getByRole("button", { name: /Things to check in person/ }));
        const list = screen.getByRole("region", { name: "Things to check in person" });
        for (const topic of registry.topics.filter((entry) => entry.counted)) {
            expect(within(list).getByRole("heading", { name: topic.name })).toBeInTheDocument();
            for (const item of topic.checkInPerson ?? []) expect(list).toHaveTextContent(item);
        }
        expect(within(list).queryByRole("heading", { name: "Family view" })).toBeNull();
        expect(within(list).queryByRole("heading", { name: "Noise" })).toBeNull();
        expect(list.contains(document.activeElement)).toBe(true);
    });

    it("closes with Close", () => {
        draw(foundAnswer("NB1 4XY"));
        fireEvent.click(screen.getByRole("button", { name: /Questions to ask: 1/ }));
        expect(screen.getByRole("region", { name: "Questions to ask" })).toHaveTextContent(
            "Which childcare provider",
        );
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("region", { name: "Questions to ask" })).toBeNull();
    });
});

describe("AreaResult: the Chapters bar (v3 review; replaces the Jump to row of AREA-41)", () => {
    afterEach(() => {
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
    });

    it("lists the four chapters, then Not yet covered and How we got this", () => {
        draw(foundAnswer("NB1 4XY"));
        const nav = screen.getByRole("navigation", { name: "Chapters" });
        const labels = within(nav)
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(labels).toEqual([
            "Daily life & getting around",
            "Safety, flood & environment",
            "Homes, costs & broadband",
            "Wider context",
            "Not yet covered",
            "How we got this",
        ]);
    });

    it("moves focus to the chapter's heading when one is chosen", () => {
        draw(foundAnswer("NB1 4XY"));
        Element.prototype.scrollIntoView = vi.fn();
        fireEvent.click(
            within(screen.getByRole("navigation", { name: "Chapters" })).getByRole("link", {
                name: "Homes, costs & broadband",
            }),
        );
        expect(document.activeElement).toBe(
            screen.getByRole("heading", { level: 2, name: "Homes, costs & broadband" }),
        );
        expect(document.activeElement).toHaveAttribute("tabindex", "-1");
    });

    it("moves focus to the Not yet covered here and How we got this headings", () => {
        draw(foundAnswer("NB1 4XY"));
        Element.prototype.scrollIntoView = vi.fn();
        const nav = screen.getByRole("navigation", { name: "Chapters" });
        fireEvent.click(within(nav).getByRole("link", { name: "Not yet covered" }));
        expect(document.activeElement).toBe(
            screen.getByRole("heading", { name: "Not yet covered here" }),
        );
        fireEvent.click(within(nav).getByRole("link", { name: "How we got this" }));
        expect(document.activeElement).toBe(
            screen.getByRole("heading", { name: "How we got this" }),
        );
    });

    it("is not drawn on a phone", () => {
        draw(foundAnswer("NB1 4XY"), { phone: true });
        expect(screen.queryByRole("navigation", { name: "Chapters" })).toBeNull();
    });

    // 14 Dec 2026 (FE-122; founder: "Remove them"): the per-topic links under each chapter heading ("Topics in <chapter>") are gone, as
    // the approved render draws; the Chapters bar and the topic rows stay.
    it("draws no per-topic link list under the chapter headings (FE-122), on any width", () => {
        draw(foundAnswer("NB1 4XY"));
        expect(document.querySelectorAll("[data-topic-links]")).toHaveLength(0);
        expect(screen.queryByRole("list", { name: /^Topics in / })).toBeNull();
        const homes = screen.getByRole("heading", { level: 2, name: "Homes, costs & broadband" });
        expect(homes.nextElementSibling?.querySelector("#topic-sold-nearby")).not.toBeNull();
    });
});

describe("AreaResult: sources inline on each fact line (FE-127), and How we got this folds (FE-122)", () => {
    it("puts every topic row's stamps on its level line, after the area words, in a list named for the topic, with no fold", () => {
        draw(foundAnswer("NB1 4XY"));
        let several = 0;
        for (const topic of topicRows()) {
            const name = within(topic).getByRole("heading", { level: 3 }).textContent ?? "";
            const stamps = [...topic.querySelectorAll("[data-stamp]")];
            // No topic row folds its sources (FE-127, amending FE-122 for topic rows).
            expect(topic.querySelectorAll("details"), name).toHaveLength(0);
            if (stamps.length === 0) continue;
            if (stamps.length >= 2) several++;
            const line = topic.querySelector("[data-level-line]")!;
            const list = within(topic).getByRole("list", { name: `Sources for ${name}` });
            expect(line).toContainElement(list);
            for (const stamp of stamps) expect(list).toContainElement(stamp as HTMLElement);
            // The area words come first on the same line; its text (not its blank space) sits above the row's open-the-topic area.
            const level = line.querySelector("p");
            if (level !== null) expect(line.firstElementChild).toBe(level);
            expect(line.className).not.toContain("z-10");
            for (const stamp of stamps) expect(stamp.closest(".z-10")).not.toBeNull();
        }
        // The sample has rows with two and three sources (Getting around, Schools, Family view, Housing affordability).
        expect(several).toBe(4);
    });

    it("shows Recorded crime's stamp as a line of its own, since the row has no level words", () => {
        draw(foundAnswer("NB1 4XY"));
        const crime = document.getElementById("topic-crime")!;
        const line = crime.querySelector("[data-level-line]")!;
        expect(line.querySelector("p")).toBeNull();
        expect(line).toHaveTextContent("Synthetic sample, shaped like the police.uk crime data");
    });

    it("puts each At a glance card's stamp on its From the postcode centre line, with no list of one", () => {
        draw(foundAnswer("NB1 4XY"));
        const cards = document.querySelectorAll("#at-a-glance li[data-glance-slot]");
        expect(cards).toHaveLength(4);
        for (const card of cards) {
            const line = card.querySelector("[data-level-line]")!;
            expect(line.querySelector("p")).toHaveTextContent("From the postcode centre");
            expect(line.querySelectorAll("[data-stamp]")).toHaveLength(1);
            expect(line.querySelector("ul")).toBeNull();
        }
    });

    it("never folds the single stamp of an At a glance figure or a nearby place", () => {
        draw(foundAnswer("NB1 4XY"));
        const glanceStamps = [
            ...document.querySelectorAll("[data-area-found] [data-stamp]"),
        ].filter((stamp) => !stamp.closest("#topics") && !stamp.closest("#how-we-got-this"));
        expect(glanceStamps.length).toBeGreaterThan(4);
        for (const stamp of glanceStamps) expect(stamp.closest("details")).toBeNull();
    });

    it("folds How we got this's line per topic, and keeps the note and the About the data link outside the fold", () => {
        draw(foundAnswer("NB1 4XY"));
        const how = screen.getByRole("region", { name: "How we got this" });
        const fold = how.querySelector<HTMLDetailsElement>("details[data-sources-fold]")!;
        expect(fold.open).toBe(false);
        expect(fold.querySelector("summary")).toHaveAccessibleName(
            "Show sources and limits for each topic",
        );
        expect(fold.querySelectorAll("li").length).toBeGreaterThanOrEqual(registry.topics.length);
        // No fold inside the fold.
        expect(fold.querySelectorAll("details")).toHaveLength(0);
        const note = within(how).getByText(/Distances are straight-line/);
        expect(note.closest("details")).toBeNull();
        expect(
            within(how)
                .getByRole("link", { name: /About the data →/ })
                .closest("details"),
        ).toBeNull();
    });
});

describe("AreaResult: rows, stamps and links", () => {
    it("draws every shown topic as a row, once, in the review's chapter order, with no commute row", () => {
        draw(foundAnswer("NB1 4XY"));
        const rows = topicRows();
        const headings = rows.map(
            (row) => within(row).getByRole("heading", { level: 3 }).textContent,
        );
        expect(headings).toEqual(CHAPTER_ORDER.map(nameOf));
        expect(new Set(headings)).toEqual(
            new Set(
                registry.topics
                    .filter((topic) => topic.kind !== "route-only")
                    .map((topic) => topic.name),
            ),
        );
        expect(screen.queryByText(/commute/i)).toBeNull();
    });

    it("heads each chapter with an h2 and shows a right-aligned headline only where the record holds one", () => {
        draw(foundAnswer("NB1 4XY"));
        const topics = screen.getByRole("region", { name: "Topics" });
        expect(
            within(topics)
                .getAllByRole("heading", { level: 2 })
                .map((heading) => heading.textContent),
        ).toEqual([
            "Daily life & getting around",
            "Safety, flood & environment",
            "Homes, costs & broadband",
            "Wider neighbourhood context",
        ]);
        const headline = (key: string) =>
            document.querySelector(`#topic-${key} [data-headline]`) as HTMLElement | null;
        expect(headline("sold-nearby")).toHaveTextContent("£184,000latest sale");
        expect(headline("sold-nearby")).toHaveAttribute("aria-hidden", "true");
        // A decile ruler only where the record holds a decile (deprivation 3): three of ten segments filled.
        const ruler = headline("deprivation")?.querySelector("[data-decile-ruler]");
        expect(ruler?.children).toHaveLength(10);
        const filled = [...(ruler?.children ?? [])].filter((segment) =>
            segment.className.includes("bg-(--color-accent-complement)"),
        );
        expect(filled).toHaveLength(3);
        expect(headline("transport-connectivity")).toHaveTextContent("61.07");
        expect(headline("transport-connectivity")?.querySelector("[data-decile-ruler]")).toBeNull();
        // The broadband bar's width is the record's own percentage.
        const bar = headline("broadband")?.querySelector(
            "[data-coverage-line] span",
        ) as HTMLElement;
        expect(bar.style.width).toBe("86%");
        expect(headline("flood")).toBeNull();
        // Green space and its bar (DA-48) left the product (DA-58): no row, no headline.
        expect(document.getElementById("topic-green-space")).toBeNull();
    });

    it("draws the area figures from the answer: the places-held count and one distance bar per place with a bar (DA-48)", () => {
        const answer = foundAnswer("NB1 4XY");
        draw(answer);
        const plaque = document.querySelector("[data-coverage-plaque]") as HTMLElement;
        expect(plaque).toHaveTextContent(`${answer.result.heldPlaces.count} nearby places held`);
        const bars = [...document.querySelectorAll<HTMLElement>("[data-distance-bar]")];
        expect(bars.map((bar) => Number(bar.dataset.distanceBar)).sort()).toEqual(
            answer.result.heldPlaces.bars.map((bar) => bar.percent).sort(),
        );
    });

    it("hides the count and draws no bars for an answer without the area figures (an older answer, rule 7)", () => {
        const answer = structuredClone(foundAnswer("NB1 4XY"));
        delete (answer.result as { heldPlaces?: unknown }).heldPlaces;
        draw(answer);
        expect(document.querySelector("[data-places-held]")).toBeNull();
        expect(document.querySelector("[data-distance-bar]")).toBeNull();
    });

    it("shows every stamp as the sample's own label with an icon: no link, no arrow, no real dataset name alone (FE-107)", () => {
        const { container } = draw(foundAnswer("NB1 4XY"));
        const stamps = [...container.querySelectorAll("[data-stamp]")];
        expect(stamps.length).toBeGreaterThan(15);
        for (const stamp of stamps) {
            expect(stamp.tagName).toBe("SPAN");
            expect(stamp.textContent).toMatch(/^Synthetic sample, shaped like /);
            expect(stamp.textContent).not.toContain("↗");
            expect(stamp.querySelectorAll("svg")).toHaveLength(1);
            expect(stamp.closest("a")).toBeNull();
        }
        expect(screen.queryAllByRole("link", { name: /opens the official source/ })).toHaveLength(
            0,
        );
    });

    it("gives every outbound link noreferrer and a new tab", () => {
        const { container } = draw(foundAnswer("NB1 4XY"));
        const outbound = [...container.querySelectorAll<HTMLAnchorElement>("a[href^='http']")];
        expect(outbound.length).toBeGreaterThan(5);
        for (const link of outbound) {
            expect(link.rel, link.href).toBe("noopener noreferrer");
            expect(link.target).toBe("_blank");
        }
    });

    it("carries the postcode only in the Google Maps link, which says Google will see it (AREA-18)", () => {
        const { container } = draw(foundAnswer("NB1 4XY"));
        const withPostcode = [...container.querySelectorAll<HTMLAnchorElement>("a[href]")].filter(
            (a) => /NB1(%20|\+| )4XY/i.test(a.href),
        );
        expect(withPostcode.map((a) => a.textContent)).toEqual(["Open in Google Maps ↗"]);
        expect(screen.getByText("Google will see this postcode")).toBeInTheDocument();
        expect(screen.queryByText(/Satellite/)).toBeNull();
    });

    it("shows the flood link row first and the long-term row after it, with no status (AREA-14, AREA-21)", () => {
        draw(foundAnswer("NB1 4XY"));
        const row = document.getElementById("topic-flood") as HTMLElement;
        expect(row).toHaveTextContent(
            "Flood warnings change hour by hour, so we don't keep a copy.",
        );
        const links = within(row)
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(links.indexOf("Check GOV.UK flood warnings ↗")).toBeGreaterThanOrEqual(0);
        expect(links.indexOf("Check GOV.UK flood warnings ↗")).toBeLessThan(
            links.indexOf("Check your long-term flood risk (gov.uk) ↗"),
        );
        expect(
            within(row).getByRole("link", { name: "Check GOV.UK flood warnings ↗" }),
        ).toHaveAttribute("href", "https://check-for-flooding.service.gov.uk/");
        expect(row.textContent).not.toMatch(/\b(clear|safe|live|no warnings)\b/i);
    });
});

describe("AreaResult: Not yet covered here (TOPIC-12, TOPIC-37, TOPIC-41)", () => {
    it("lists the route-only topics with their official links and no facts", () => {
        draw(foundAnswer("NB1 4XY"));
        const section = screen.getByRole("region", { name: "Not yet covered here" });
        expect(section).toHaveTextContent(
            "We haven't checked these for this postcode. Each one says what it is and links to the official place to check.",
        );
        expect(
            within(section)
                .getAllByRole("heading", { level: 3 })
                .map((h) => h.textContent),
        ).toEqual([
            "Council tax band of a home",
            "Energy certificate of a home",
            "Mobile by network",
            "Noise",
            "Ground and mining",
        ]);
        expect(
            within(section).getByRole("link", { name: "Check an energy certificate" }),
        ).toHaveAttribute("href", "/energy-certificate");
        expect(
            within(section).getByRole("link", { name: "Find an energy certificate (gov.uk) ↗" }),
        ).toBeInTheDocument();
        expect(
            within(section).getByRole("link", { name: "Ofcom's coverage checker ↗" }),
        ).toBeInTheDocument();
        expect(within(section).getAllByText("Check this: we haven't checked it")).toHaveLength(4);
        expect(within(section).getByText("Check this for a home")).toBeInTheDocument();
        expect(section.textContent).not.toMatch(/\b(safe|verified|approved|clear)\b/i);
        // No figure, count or status for the postcode on the topics that hold none (the noise sentence names its 2021 model year).
        for (const name of [
            "Council tax band of a home",
            "Energy certificate of a home",
            "Mobile by network",
            "Ground and mining",
        ]) {
            expect(
                within(section).getByRole("heading", { name }).closest("li")?.textContent,
            ).not.toMatch(/\d/);
        }
    });

    it("never sends the postcode to the energy certificate page", () => {
        draw(foundAnswer("NB1 4XY"));
        const link = screen.getByRole("link", { name: "Check an energy certificate" });
        expect(link.getAttribute("href")).toBe("/energy-certificate");
    });
});

describe("AreaResult: gaps (AREA-07, AREA-47)", () => {
    it("lists NB7 1RR's gaps in their own words and keeps the rest", () => {
        draw(foundAnswer("NB7 1RR"));
        const gaps = screen.getByRole("region", { name: "Gaps on this page" });
        expect(gaps).toHaveTextContent(
            "RadonNot known right nowWe don't hold a current copy of this source.",
        );
        expect(gaps).toHaveTextContent(
            "No broadband coverage figure for this postcode in this source",
        );
        expect(within(gaps).getAllByText("Housing affordability")).toHaveLength(2);
        expect(gaps).toHaveTextContent("No affordability ratio for this area in this source");
        expect(gaps).toHaveTextContent("No average private rent for this area in this source");
        expect(gaps).toHaveTextContent("This is not the same as no flood risk.");
        // The other topics still show.
        expect(screen.getByRole("heading", { name: "Schools" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Try again/ })).toBeNull();
    });

    it("has no Gaps on this page when the only gap is drawn under its row", () => {
        draw(foundAnswer("NB1 4XY"));
        expect(screen.queryByRole("region", { name: "Gaps on this page" })).toBeNull();
        expect(document.getElementById("topic-everyday-places")).toHaveTextContent(
            "Childcare: no record in this source",
        );
    });
});

describe("AreaResult: every source unavailable (AREA-31, AREA-34)", () => {
    it("keeps every row, each saying Not known right now, with one line to About the data and no Try again", () => {
        draw(everySourceFailed(foundAnswer("NB7 1RR"), "NB2 2AA"), { sample: false });
        expect(screen.getByText("We can't reach our stored copies right now")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "About the data" })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        expect(screen.queryByRole("button", { name: /Try again/i })).toBeNull();
        // The place data failed, so the places-held count is hidden, never shown as 0 (DA-48 note: "Hide the count").
        expect(document.querySelector("[data-places-held]")).toBeNull();
        const rows = topicRows();
        expect(rows).toHaveLength(
            registry.topics.filter((topic) => topic.kind !== "route-only").length,
        );
        for (const topic of registry.topics.filter((entry) => entry.counted)) {
            expect(document.getElementById(`topic-${topic.key}`), topic.key).toHaveTextContent(
                "Not known right now",
            );
        }
        expect(screen.getByRole("region", { name: "At a glance" })).toHaveTextContent(
            "0 of 14 topics returned facts",
        );
    });

    it("shows no notice for the samples", () => {
        draw(foundAnswer("NB7 1RR"));
        expect(screen.queryByText("We can't reach our stored copies right now")).toBeNull();
    });
});

describe("AreaResult: How we got this, Coming next and the right column", () => {
    it("ends with How we got this: the note, a line per topic and the About the data link (AREA-27)", () => {
        draw(foundAnswer("NB1 4XY"));
        const how = screen.getByRole("region", { name: "How we got this" });
        expect(how).toHaveTextContent("Distances are straight-line from the centre of NB1 4XY.");
        expect(how).toHaveTextContent(
            "named under each fact: Northbridge Central 003 and the Northbridge council area.",
        );
        expect(how).toHaveTextContent("The 1 km square around the postcode is the area for radon.");
        expect(how).toHaveTextContent("Sample data: every place is a made-up example.");
        expect(within(how).getAllByRole("listitem").length).toBeGreaterThanOrEqual(
            registry.topics.length,
        );
        expect(within(how).getByRole("link", { name: /About the data →/ })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        expect(
            within(how).getByRole("link", {
                name: "Government road and rail noise mapping (gov.uk) ↗",
            }),
        ).toBeInTheDocument();
    });

    it("holds the limits the specifications put here: buses, flood counts, council tax and connectivity (TOPIC-44, TOPIC-50, TOPIC-52, TOPIC-54)", () => {
        draw(foundAnswer("NB1 4XY"));
        const how = screen.getByRole("region", { name: "How we got this" });
        expect(how).toHaveTextContent("Departure times do not establish that a bus runs on time");
        expect(how).toHaveTextContent(
            "Published counts of properties per likelihood category are not a property-level result",
        );
        expect(how).toHaveTextContent(
            "Charges by band for the whole council. They do not establish which band any one home is in",
        );
        expect(how).toHaveTextContent("A published position for an area.");
        // Not the limits of other topics.
        expect(how).not.toHaveTextContent("Counts of recorded incidents by category and month");
    });

    it("says nothing about sample data for a real answer", () => {
        draw(foundAnswer("NB1 4XY"), { sample: false });
        expect(screen.getByRole("region", { name: "How we got this" })).not.toHaveTextContent(
            "Sample data",
        );
    });

    it("describes saving a home only in Coming next, with no button, link or field (AREA-11)", () => {
        draw(foundAnswer("NB1 4XY"));
        const panel = screen.getByRole("region", { name: "Coming next — not available yet" });
        expect(within(panel).queryAllByRole("button")).toHaveLength(0);
        expect(within(panel).queryAllByRole("link")).toHaveLength(0);
        expect(within(panel).queryAllByRole("textbox")).toHaveLength(0);
        expect(panel).toHaveTextContent(/saving a home/i);
    });

    it("lists places nearest first with distances from the engine and a walking time only where held", () => {
        draw(foundAnswer("NB1 4XY"));
        const column = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const items = within(column).getAllByRole("listitem");
        // The kind and walking time on the left, no middots; the engine's distance on the right.
        expect(items[0]).toHaveTextContent("Mill Court bus stopBus stop — 2 min walk");
        expect(items[0]).toHaveTextContent(/120 m$/);
        expect(within(column).getByText("Northbridge Gurdwara").closest("li")).toHaveTextContent(
            "Place of worship — Walking time not recorded",
        );
        expect(column.textContent).not.toContain("·");
    });

    it("lists places in rising distance, whatever order the records come in", () => {
        const answer = structuredClone(foundAnswer("NB1 4XY"));
        answer.records.reverse();
        draw(answer);
        const column = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const metres = within(column)
            .getAllByRole("listitem")
            .map((item) =>
                Number((/([\d,]+) m$/.exec(item.textContent ?? "") ?? [])[1]?.replace(",", "")),
            );
        expect(metres.length).toBeGreaterThan(8);
        expect(metres.every((value) => Number.isFinite(value))).toBe(true);
        expect(metres).toEqual([...metres].sort((a, b) => a - b));
    });

    it("says which area each fact covers under its row (DA-14)", () => {
        draw(foundAnswer("NB1 4XY"));
        const level = (key: string) => document.getElementById(`topic-${key}`)?.textContent ?? "";
        expect(level("getting-around")).toContain("From the postcode centre");
        expect(level("planning-nearby")).toContain(
            "Applications within 500 m of the postcode centre",
        );
        expect(level("radon")).toContain("The 1 km square around this postcode");
        expect(level("council-tax-by-band")).toContain("Council area: Northbridge");
        expect(level("deprivation")).toContain("Neighbourhood: Northbridge Central 003");
    });

    it("offers no Compare, Set priorities, Ask about this area, Print or map (FE-105)", () => {
        draw(foundAnswer("NB1 4XY"));
        for (const name of [
            /Compare/,
            /Set priorities/,
            /Ask about this area/,
            /\bPrint\b/,
            /City Explorer/,
        ]) {
            expect(screen.queryByText(name)).toBeNull();
        }
    });
});

describe("AreaResult: wording and layout details", () => {
    afterEach(() => {
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
    });

    it("says topic, not topics, for a count of one", () => {
        const answer = structuredClone(foundAnswer("NB1 4XY"));
        answer.result.glance.notKnown = 1;
        draw(answer);
        expect(screen.getByRole("button", { name: /Not known: 1 topic$/ })).toBeInTheDocument();
        expect(screen.queryByText(/1 topics/)).toBeNull();
    });

    it("says topics for a count of three on a phone tile too", () => {
        draw(foundAnswer("NB7 1RR"), { phone: true });
        expect(screen.getByRole("region", { name: "At a glance" })).toHaveTextContent(
            "Not known3topics",
        );
        const answer = structuredClone(foundAnswer("NB7 1RR"));
        answer.result.glance.notKnown = 1;
        document.body.innerHTML = "";
        draw(answer, { phone: true });
        expect(screen.getByRole("region", { name: "At a glance" })).toHaveTextContent(
            "Not known1topic",
        );
        expect(screen.getByRole("region", { name: "At a glance" })).not.toHaveTextContent(
            "1 topics",
        );
    });

    it("draws the Places ledger once, under How we got this when the window has no room for the right column (v3 mobile)", () => {
        // jsdom's window is 1024 px, narrower than the 74 rem the right column needs (usePanelLayout).
        draw(foundAnswer("NB1 4XY"));
        const places = screen.getAllByRole("complementary", { name: "Places near NB1 4XY" });
        expect(places).toHaveLength(1);
        const how = screen.getByRole("region", { name: "How we got this" });
        expect(
            how.compareDocumentPosition(places[0]!) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("says the Noise row has no map layer and makes no claim about rail noise (rule 1)", () => {
        draw(foundAnswer("NB1 4XY"));
        const noise = screen.getByRole("heading", { name: "Noise" }).closest("li");
        expect(noise).toHaveTextContent("Check this for a home");
        // The official link's own name (it says "road and rail noise mapping") is not the row's claim.
        const claim = (noise?.textContent ?? "").replace(
            /Government road and rail noise mapping \(gov\.uk\) ↗/,
            "",
        );
        expect(claim).not.toMatch(/map|rail noise/i);
    });

    it("ties 'Google will see this postcode' to its link (aria-describedby)", () => {
        draw(foundAnswer("NB1 4XY"));
        const link = screen.getByRole("link", { name: "Open in Google Maps ↗" });
        const note = document.getElementById(link.getAttribute("aria-describedby") ?? "");
        expect(note).toHaveTextContent("Google will see this postcode");
        expect(link).toHaveAccessibleDescription("Google will see this postcode");
    });

    it("scrolls a jump to the top of the viewport and respects reduced motion", () => {
        draw(foundAnswer("NB1 4XY"));
        const scroll = vi.fn();
        Element.prototype.scrollIntoView = scroll;
        window.matchMedia = ((query: string) => ({
            matches: query.includes("prefers-reduced-motion"),
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        })) as unknown as typeof window.matchMedia;
        fireEvent.click(
            within(screen.getByRole("navigation", { name: "Chapters" })).getByRole("link", {
                name: "Homes, costs & broadband",
            }),
        );
        expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
        scroll.mockClear();
        window.matchMedia = ((query: string) => ({
            matches: false,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        })) as unknown as typeof window.matchMedia;
        fireEvent.click(
            within(screen.getByRole("navigation", { name: "Chapters" })).getByRole("link", {
                name: "Homes, costs & broadband",
            }),
        );
        expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
    });

    it("draws an icon tile for each topic row and for each place, and the gap as a pill", () => {
        draw(foundAnswer("NB1 4XY"));
        expect(document.querySelectorAll("#topics li[id^='topic-'] [data-tile] svg").length).toBe(
            15,
        );
        const places = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        // Each place carries its category pin (v3 review, "Category-pinned").
        expect(places.querySelectorAll("li [data-pin] svg").length).toBeGreaterThan(8);
        const gaps = screen.getAllByText("Childcare: no record in this source", {
            selector: "[data-gap-pill]",
        });
        expect(gaps.length).toBe(2);
        // The amber gap cue of the v3 review (the warning colour, always with its words).
        for (const gap of gaps) expect(gap.className).toMatch(/status-warning/);
    });

    it("follows a topic link in a count's list without changing the address, and focuses the topic heading", () => {
        window.history.replaceState(null, "", "/area#postcode=NB7%201RR");
        Element.prototype.scrollIntoView = vi.fn();
        draw(foundAnswer("NB7 1RR"));
        fireEvent.click(screen.getByRole("button", { name: /11 found/ }));
        const list = screen.getByRole("region", { name: "Topics with facts" });
        fireEvent.click(within(list).getByRole("link", { name: "Schools" }));
        expect(window.location.hash).toBe("#postcode=NB7%201RR");
        expect(document.activeElement?.textContent).toBe("Schools");
        fireEvent.click(screen.getByRole("button", { name: /Questions to ask: 9/ }));
        const questions = screen.getByRole("region", { name: "Questions to ask" });
        fireEvent.click(within(questions).getAllByRole("link")[0] as HTMLElement);
        expect(window.location.hash).toBe("#postcode=NB7%201RR");
        window.history.replaceState(null, "", "/");
    });

    it("shows a not-covered topic in its own row and leaves it out of the Not known list", () => {
        draw(radonNotCovered(foundAnswer("NB7 1RR")));
        expect(document.getElementById("topic-radon")).toHaveTextContent(
            "Not covered for this area",
        );
        fireEvent.click(screen.getByRole("button", { name: /Not known: 2 topics/ }));
        const list = screen.getByRole("region", { name: "Topics not known" });
        expect(
            within(list)
                .getAllByRole("link")
                .map((link) => link.textContent),
        ).toEqual(["Flood", "Transport connectivity"]);
    });

    it("lists as many Not known topics as the count says", () => {
        draw(foundAnswer("NB7 1RR"));
        expect(screen.getByRole("button", { name: /Not known: 3 topics/ })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Not known: 3 topics/ }));
        const list = screen.getByRole("region", { name: "Topics not known" });
        expect(
            within(list)
                .getAllByRole("link")
                .map((link) => link.textContent),
        ).toEqual(["Flood", "Radon", "Transport connectivity"]);
        // Green space was the sample's one not-covered row until DA-58 removed it (24 Dec 2026).
        expect(document.getElementById("topic-green-space")).toBeNull();
    });
});

describe("AreaResult: the border notice (AREA-32, AREA-35)", () => {
    afterEach(() => {
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
    });

    it("says places across the border may be missing when the answer says the search crosses it, and keeps every topic", () => {
        const answer = structuredClone(foundAnswer("NB7 1RR"));
        answer.result.crossesBorder = true;
        draw(answer);
        const notice = screen.getByRole("region", { name: "Some places may be missing" });
        expect(notice).toHaveTextContent(
            "The search around this postcode reaches into another nation, which we don't cover yet.",
        );
        expect(notice).toHaveTextContent(
            "Everything shown is in England; places across the border may be missing from the lists and the map.",
        );
        // The topics are all still there, and the notice is not the heading that takes focus on arrival.
        expect(topicRows()).toHaveLength(
            registry.topics.filter((t) => t.kind !== "route-only").length,
        );
        expect(within(notice).getByRole("heading")).not.toHaveAttribute("data-state-heading");
    });

    it("leaves a topic with nothing found reading as 'no record', never as 'none exist' or clean, at the border (AREA-35)", () => {
        const answer = structuredClone(foundAnswer("NB7 1RR"));
        answer.result.crossesBorder = true;
        draw(answer);
        expect(
            screen.getAllByText(/No supermarket found within 3\.1 miles in this source/).length,
        ).toBeGreaterThan(0);
        expect(screen.queryByText(/none exist|no supermarkets/i)).toBeNull();
    });

    it("shows no border notice when the answer says the search stays in England", () => {
        draw(foundAnswer("NB7 1RR"));
        expect(screen.queryByText("Some places may be missing")).toBeNull();
    });
});

// 7D: a park measured to its nearest edge (DA-51) makes How we got this say so, in the record's own method words; the sample says nothing more.
describe("AreaResult: How we got this names a distance measured another way (7D)", () => {
    const EDGE = "to the nearest edge of the park, straight-line from the postcode centre";
    it("adds the park's method after the straight-line sentence", () => {
        const answer = structuredClone(foundAnswer("NB1 4XY"));
        const park = answer.records.find((record) => record.id === "NB1-4XY-AREA-AMENITY-2");
        if (!park) throw new Error("no park");
        Object.assign(park.value as Record<string, unknown>, {
            distanceMethod: EDGE,
            measuredTo: "nearest-edge",
        });
        draw(answer, { sample: false });
        const how = screen.getByRole("region", { name: "How we got this" });
        expect(how).toHaveTextContent(
            `Distances are straight-line from the centre of NB1 4XY. Some distances are measured ${EDGE}.`,
        );
    });

    it("says nothing more for the sample, whose distances are all straight lines", () => {
        draw(foundAnswer("NB1 4XY"));
        const how = screen.getByRole("region", { name: "How we got this" });
        expect(how).not.toHaveTextContent("Some distances are measured");
    });
});
