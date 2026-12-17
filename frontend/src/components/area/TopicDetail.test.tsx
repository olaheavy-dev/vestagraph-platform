import { fireEvent, render, screen, within } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import { sampleAnswer } from "@/lib/area/sample-answers";
import { topicDetail, type FactContext } from "@/lib/area/topic-detail";
import type { Found, TopicRegistry } from "@/lib/area/types";
import { resultView } from "@/lib/area/view";
import { TopicDetail } from "./TopicDetail";

const registry = pilotTopics as unknown as TopicRegistry;

function detailOf(postcode: string, key: string) {
    const answer = sampleAnswer(postcode) as Found;
    const view = resultView(answer, registry, { sample: true, placeName: null });
    return topicDetail(key, answer, view, registry);
}

function draw(
    postcode: string,
    key: string,
    props: {
        onClose?: () => void;
        renderFactAction?: (fact: FactContext, factTitle: string) => React.ReactNode;
    } = {},
) {
    return render(
        <TopicDetail
            detail={detailOf(postcode, key)}
            onClose={props.onClose ?? (() => {})}
            {...(props.renderFactAction ? { renderFactAction: props.renderFactAction } : {})}
        />,
    );
}

const follows = (earlier: Element, later: Element) =>
    Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("TopicDetail: the parts, in the order of the design (B29, TOPIC-01 without the map)", () => {
    it("shows the title and headline, the facts, the gaps, What to do next, Explain this and the source stamps, in that order", () => {
        draw("NB1 4XY", "everyday-places");
        const title = screen.getByRole("heading", { level: 2, name: "Everyday places" });
        const fact = screen.getByRole("heading", { name: "Mill Court pharmacy" });
        const gap = screen.getByText("No childcare found nearby in this source");
        const next = screen.getByRole("heading", { name: "What to do next" });
        const explain = screen.getByRole("heading", { name: "Explain this" });
        // A stamp's label is split around its icon (FE-127: the icon and the first word stay together), so it is found by its whole text.
        const stamp = screen.getAllByText(
            (_, el) =>
                el?.hasAttribute("data-stamp") === true &&
                el.textContent === "Synthetic sample, shaped like an OpenStreetMap extract",
        )[0] as HTMLElement;
        expect(follows(title, fact)).toBe(true);
        expect(follows(fact, gap)).toBe(true);
        expect(follows(gap, next)).toBe(true);
        expect(follows(next, explain)).toBe(true);
        // Each fact and gap carries its own source stamp (REPORT-01), so the stamps sit with them, not after Explain this.
        expect(follows(fact, stamp)).toBe(true);
        expect(follows(stamp, next)).toBe(true);
    });

    it("draws each fact's and gap's own source stamp after its Report a problem slot (REPORT-01)", () => {
        const { container } = draw("NB1 4XY", "everyday-places", {
            renderFactAction: (fact) => <span>report {fact.recordId}</span>,
        });
        const cards = Array.from(container.querySelectorAll("[data-fact], [data-gap]"));
        expect(cards).toHaveLength(7);
        for (const card of cards) {
            const slot = card.querySelector("[data-fact-action]");
            const stamp = card.querySelector("[data-stamp]");
            expect(slot, card.getAttribute("aria-label") ?? "").not.toBeNull();
            expect(stamp).not.toBeNull();
            expect(follows(slot as Element, stamp as Element)).toBe(true);
        }
        // No second list of stamps at the end.
        expect(container.querySelectorAll("[data-stamp]")).toHaveLength(7);
    });

    it("lists the topic's stamps at the end only when it has no fact or gap to carry them", () => {
        const detail = { ...detailOf("NB1 4XY", "flood"), facts: [], gaps: [] };
        const { container } = render(<TopicDetail detail={detail} onClose={() => {}} />);
        expect(container.querySelectorAll("[data-stamp]").length).toBeGreaterThan(0);
    });

    // FE-122 (founder, 14 Dec 2026: "Only rows with 2+ stamps (Recommended)", "All stamps"): the end list folds only with two or more.
    it("folds the topic's end stamps behind Show sources when there are two or more, and leaves one in view", () => {
        const base = { ...detailOf("NB1 4XY", "flood"), facts: [], gaps: [] };
        const one = {
            name: "Synthetic sample, shaped like an Environment Agency dataset",
            icon: "document",
        } as const;
        const two = {
            name: "Synthetic sample, shaped like a council dataset",
            icon: "document",
        } as const;
        const single = render(
            <TopicDetail detail={{ ...base, stamps: [one] }} onClose={() => {}} />,
        );
        expect(single.container.querySelectorAll("[data-stamp]")).toHaveLength(1);
        expect(single.container.querySelector("details")).toBeNull();
        single.unmount();
        const { container } = render(
            <TopicDetail detail={{ ...base, stamps: [one, two] }} onClose={() => {}} />,
        );
        const fold = container.querySelector<HTMLDetailsElement>("details[data-sources-fold]")!;
        expect(fold.open).toBe(false);
        expect(fold.querySelectorAll("[data-stamp]")).toHaveLength(2);
        expect(fold.querySelector("summary")).toHaveAccessibleName(`Show sources for ${base.name}`);
    });

    it("quotes the headline under the title", () => {
        draw("NB1 4XY", "schools");
        expect(screen.getByText("Primary 450 m · Secondary 1,100 m")).toBeInTheDocument();
    });

    it("says Explanation not yet available when there is no reviewed text (TOPIC-24)", () => {
        draw("NB1 4XY", "crime");
        const section = screen.getByRole("heading", { name: "Explain this" }).parentElement;
        expect(section).toHaveTextContent("Explanation not yet available");
        // No chat is built: no "Ask more about this" link (TOPIC-24).
        expect(screen.queryByText(/Ask more about this/)).toBeNull();
    });

    it("lists the question and every check in person under What to do next (TOPIC-10)", () => {
        draw("NB1 4XY", "everyday-places");
        const section = screen.getByRole("heading", { name: "What to do next" }).parentElement;
        const items = within(section as HTMLElement)
            .getAllByRole("listitem")
            .map((item) => item.textContent);
        expect(items).toEqual([
            "Ask: “Which childcare provider do people living here use, and how far away is it?”",
            "Check in person: Visit at the times you would normally shop or use services.",
            "Check in person: Check how the walk feels on the way there and back, including the paths and crossings.",
            "Check in person: If you need a GP surgery, dentist or childcare provider, ask whether it is taking new registrations.",
        ]);
    });

    it("marks its root with the topic key, so a test or the page can find the open detail", () => {
        const { container } = draw("NB1 4XY", "flood");
        expect(container.querySelectorAll("[data-topic-detail]")).toHaveLength(1);
        expect(container.querySelector("[data-topic-detail]")).toHaveAttribute(
            "data-topic-detail",
            "flood",
        );
    });

    it("makes the scrolling part a focusable region, so a keyboard can scroll a sheet with no links (P1)", () => {
        const { container } = draw("NB1 4XY", "crime");
        const scroll = container.querySelector("[data-topic-scroll]") as HTMLElement;
        expect(scroll).toHaveAttribute("tabindex", "0");
        expect(scroll).toHaveAttribute("role", "region");
        expect(scroll).toHaveAttribute("aria-label", "Recorded crime");
    });

    it("draws the flood warnings link under its own heading before the counts, and the long-term link after them (board order)", () => {
        draw("NB1 4XY", "flood");
        const warnings = screen.getByRole("link", { name: "Check GOV.UK flood warnings ↗" });
        const counts = screen.getByRole("heading", { name: "Properties by flood likelihood" });
        const longTerm = screen.getByRole("link", {
            name: "Check your long-term flood risk (gov.uk) ↗",
        });
        expect(screen.getByRole("heading", { name: "Flood warnings" })).toBeInTheDocument();
        expect(follows(warnings, counts)).toBe(true);
        expect(follows(counts, longTerm)).toBe(true);
    });

    it("draws a Close control that closes", () => {
        const onClose = vi.fn();
        draw("NB1 4XY", "flood", { onClose });
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe("TopicDetail: facts", () => {
    it("draws each school's inspection and admissions inside its card (TOPIC-04, TOPIC-23, TOPIC-46)", () => {
        draw("NB1 4XY", "schools");
        const card = screen
            .getByRole("heading", { name: "Millbrook Primary School" })
            .closest("[data-fact]") as HTMLElement;
        expect(card).toHaveTextContent("Primary school · 450 m · 7 min walk");
        expect(card).toHaveTextContent("State-funded");
        expect(card).toHaveTextContent("Inspected March 2019 · Earlier graded framework");
        expect(card).toHaveTextContent("Quality of education");
        expect(card).toHaveTextContent(
            "Admissions 2025-26: 96 applications, 58 places offered, 60 places published",
        );
        expect(card).toHaveTextContent("Published admissions figures describe a past year.");
        expect(card).not.toHaveTextContent("Northbridge Academy");
        expect(card).not.toHaveTextContent(/stale|\bold\b/i);
    });

    it("draws counts as label and figure pairs, with the area each covers (TOPIC-06, TOPIC-22)", () => {
        draw("NB1 4XY", "crime");
        const july = screen.getByRole("heading", { name: "July 2026" }).closest("[data-fact]");
        expect(july).toHaveTextContent("Within 1 mile");
        const terms = within(july as HTMLElement).getAllByRole("term");
        const figures = within(july as HTMLElement).getAllByRole("definition");
        expect(terms.map((term) => term.textContent)).toEqual([
            "Anti-social behaviour",
            "Shoplifting",
            "Burglary",
        ]);
        expect(figures.map((figure) => figure.textContent)).toEqual(["6", "4", "2"]);
        expect(
            screen.getByText("Northbridge Central neighbourhood team, Northbridge Constabulary"),
        ).toBeInTheDocument();
    });

    it("draws the flood link row and the long-term link with a Referer-free outbound link (TOPIC-08, TOPIC-17)", () => {
        draw("NB1 4XY", "flood");
        const warnings = screen.getByRole("link", { name: "Check GOV.UK flood warnings ↗" });
        expect(warnings).toHaveAttribute("href", "https://check-for-flooding.service.gov.uk/");
        expect(warnings).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
        expect(warnings).toHaveAttribute("target", "_blank");
        expect(
            screen.getByRole("link", { name: "Check your long-term flood risk (gov.uk) ↗" }),
        ).toBeInTheDocument();
    });

    it("says Not known right now for a failed lookup, says it is not the same as no flood risk, and shows no figure (TOPIC-25)", () => {
        draw("NB7 1RR", "flood");
        expect(screen.getByText("Not known right now")).toBeInTheDocument();
        expect(
            screen.getByText(
                "We don't hold a current copy of this source. This is not the same as no flood risk.",
            ),
        ).toBeInTheDocument();
        expect(screen.queryAllByRole("definition")).toHaveLength(0);
    });

    it("keeps each fact's limit under it only where the specifications say (radon, TOPIC-27)", () => {
        draw("NB1 4XY", "radon");
        expect(
            screen.getByText(/Indicative, not definitive: the class is the highest found/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", {
                name: "Get a radon report for an address from UKradon (paid) ↗",
            }),
        ).toBeInTheDocument();
    });

    it("draws the fixed notes after the facts (TOPIC-48, TOPIC-52)", () => {
        draw("NB1 4XY", "council-tax-by-band");
        expect(
            screen.getByText(
                "The charges may include parish charges, so a home's bill can be higher or lower.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("£1,440")).toBeInTheDocument();
    });

    it("lists each bus stop's routes inside the stop's card, never a stop total (TOPIC-44)", () => {
        draw("NB1 4XY", "getting-around");
        const card = screen
            .getByRole("heading", { name: "Mill Court bus stop" })
            .closest("[data-fact]") as HTMLElement;
        expect(card).toHaveTextContent("Route 12 to Northbridge Central");
        expect(card).toHaveTextContent("4 an hour at 8am, 3 at midday");
        expect(card).toHaveTextContent("Route 14 to Harbour Estate");
        expect(card).not.toHaveTextContent("Quay Street");
    });
});

describe("TopicDetail: the Report a problem slot (C2)", () => {
    it("calls renderFactAction once per fact and per gap with its context, after the fact and before the stamps", () => {
        const seen: FactContext[] = [];
        draw("NB1 4XY", "everyday-places", {
            renderFactAction: (fact) => {
                seen.push(fact);
                return <span data-slot={fact.recordId}>report {fact.recordId}</span>;
            },
        });
        // One per fact (six places) and one for the one gap, once each.
        expect(seen.map((fact) => fact.recordId).sort()).toEqual(
            [
                "NB1-4XY-AREA-AMENITY-3",
                "NB1-4XY-AREA-AMENITY-1",
                "NB1-4XY-AREA-AMENITY-2",
                "NB1-4XY-AREA-AMENITY-10",
                "NB1-4XY-AREA-AMENITY-4",
                "NB1-4XY-AREA-AMENITY-5",
                "NB1-4XY-AREA-AMENITY-6",
            ].sort(),
        );
        expect(seen.find((fact) => fact.recordId === "NB1-4XY-AREA-AMENITY-3")).toMatchObject({
            topicKey: "everyday-places",
            recordTopic: "amenity",
            status: "recorded",
            source: { name: "Synthetic sample, shaped like an OpenStreetMap extract" },
            council: { name: "Northbridge (synthetic)", code: "E06999001" },
        });
        // The slot sits inside the fact's card.
        const card = screen
            .getByRole("heading", { name: "Mill Court pharmacy" })
            .closest("[data-fact]") as HTMLElement;
        expect(within(card).getByText("report NB1-4XY-AREA-AMENITY-3")).toBeInTheDocument();
        // And not under the summary headline or the What to do next list.
        expect(
            within(
                screen.getByRole("heading", { name: "What to do next" })
                    .parentElement as HTMLElement,
            ).queryAllByText(/^report /),
        ).toHaveLength(0);
    });

    it("calls it for a school's inspection and admissions as their own facts", () => {
        const seen: string[] = [];
        draw("NB1 4XY", "schools", {
            renderFactAction: (fact) => {
                seen.push(fact.recordId);
                return null;
            },
        });
        expect(seen).toContain("NB1-4XY-AREA-SCHOOL-INSPECTION-1");
        expect(seen).toContain("NB1-4XY-AREA-SCHOOL-DEMAND-2");
    });

    it("also gives each slot the heading of its fact, or of its gap, for the control's accessible name", () => {
        const titles = new Map<string, string>();
        draw("NB1 4XY", "everyday-places", {
            renderFactAction: (fact, title) => {
                titles.set(fact.recordId, title);
                return null;
            },
        });
        expect(titles.get("NB1-4XY-AREA-AMENITY-3")).toBe("Mill Court pharmacy");
        expect([...titles.values()].every((title) => title.trim() !== "")).toBe(true);
    });

    it("names a fact drawn under another (a school's inspection) by its parent and its own first line", () => {
        const titles = new Map<string, string>();
        draw("NB1 4XY", "schools", {
            renderFactAction: (fact, title) => {
                titles.set(fact.recordId, title);
                return null;
            },
        });
        const inspection = titles.get("NB1-4XY-AREA-SCHOOL-INSPECTION-1") ?? "";
        expect(inspection).toMatch(/^Millbrook Primary School, Inspected /);
        const demand = titles.get("NB1-4XY-AREA-SCHOOL-DEMAND-2") ?? "";
        expect(demand).toMatch(/, Admissions /);
        expect(new Set(titles.values()).size).toBe(titles.size);
    });

    it("renders nothing extra without it", () => {
        const { container } = draw("NB1 4XY", "everyday-places");
        expect(container.querySelector("[data-fact-action]")).toBeNull();
    });
});
