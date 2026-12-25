import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { CheckOutcome } from "@/lib/area/check";
import { sampleAnswer } from "@/lib/area/sample-answers";
import type { SampleSet, TopicRegistry } from "@/lib/area/types";
import { AreaCheck } from "./AreaCheck";

const checkPostcode = vi.fn();
vi.mock("@/lib/area/check", async () => {
    const real = await vi.importActual<typeof import("@/lib/area/check")>("@/lib/area/check");
    return {
        ...real,
        checkPostcode: (postcode: string, options: Parameters<typeof real.checkPostcode>[1]) =>
            (checkPostcode(postcode, options) as Promise<CheckOutcome> | undefined) ??
            real.checkPostcode(postcode, options),
    };
});

const registry = pilotTopics as unknown as TopicRegistry;
const samples: SampleSet = { postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" };

function setHash(hash: string) {
    window.location.hash = hash;
}

// The status line (role="status") repeats each state's title for screen readers, so visible text is looked up outside it.
const inPage = (text: string) =>
    screen.getAllByText(text).filter((el) => el.closest("[role='status']") === null);
// A paragraph whose whole text is `text`, even when the postcode in it sits in its own no-wrap span.
const paragraph = (text: string) =>
    screen.getByText(
        (_content, el) =>
            el?.tagName === "P" &&
            el.textContent === text &&
            el.closest("[role='status']") === null,
    );

describe("AreaCheck", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
        document.title = "Check an area";
    });
    afterEach(() => {
        window.location.hash = "";
    });

    it("shows the result of #postcode=NB1%204XY opened directly", async () => {
        setHash("#postcode=NB1%204XY");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByRole("heading", { name: "NB1 4XY" })).toBeInTheDocument();
        expect(screen.getByText("Sample data: a made-up town")).toBeInTheDocument();
    });

    // FE-122 (founder, 14 Dec 2026: "Move it to the rail (Recommended)"): the form view and its state cards sit on the 1200 px rail with
    // the back link and the h1, no longer in the 720 px inner column (InnerPage). The rail's measured positions are in the browser tests.
    it("draws the form view on the 1200 px rail with the back link and the one h1, not in the inner column", async () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        const frame = screen
            .getByRole("heading", { level: 1, name: "Check an area" })
            .closest("[data-area-form]");
        expect(frame).toHaveAttribute("data-container", "landing");
        expect(frame).toHaveClass("container-landing");
        expect(document.querySelector("[data-container=inner]")).toBeNull();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        expect(frame).toContainElement(screen.getByLabelText("Postcode"));
        // A state card sits in the same frame.
        act(() => setHash("#postcode=NB9%209ZZ"));
        await waitFor(() => expect(inPage("We don't know this postcode yet")).toHaveLength(1));
        expect(frame).toContainElement(inPage("We don't know this postcode yet")[0]!);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("shows only the form when there is no fragment", () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(screen.getByLabelText("Postcode")).toBeInTheDocument();
        expect(screen.queryByText(/Sample data/)).toBeNull();
    });

    it("answers #sample from the bundled copies, labelled Sample data, with the topic names (LAND-04)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("Sample data: a made-up town")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "NB1 4XY" })).toBeInTheDocument();
        expect(screen.getByText("Northbridge, England")).toBeInTheDocument();
        for (const topic of registry.topics.slice(0, 3)) {
            expect(screen.getAllByText(topic.name).length).toBeGreaterThan(0);
        }
        expect(screen.getByRole("link", { name: "← Check another postcode" })).toBeInTheDocument();
    });

    it("shows no Ask about this area, Compare, priorities or Print on a result (FE-105)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        for (const name of [/Ask about this area/, /Compare/, /priorities/i, /Print/]) {
            expect(screen.queryByText(name)).toBeNull();
        }
    });

    it("shows one skeleton per topic while loading, and no empty topic (AREA-06)", async () => {
        let finish!: (outcome: CheckOutcome) => void;
        checkPostcode.mockReturnValue(new Promise((done) => (finish = done)));
        setHash("#postcode=NB2%202AA");
        const { container } = render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByRole("status");
        await waitFor(() => expect(paragraph("Checking NB2 2AA…")).toBeInTheDocument());
        expect(
            paragraph("Getting each topic from our stored copies of the sources."),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Postcode")).toBeInTheDocument(); // the form stays while loading
        expect(container.querySelectorAll("[data-skeleton]")).toHaveLength(registry.topics.length);
        // The page loader for a real lookup (#625); silent, so the one status line stays the only status.
        const loader = container.querySelector(".vg-loader");
        expect(loader).toHaveAttribute("data-size", "sm");
        expect(loader).toHaveTextContent("Checking official records…");
        expect(container.querySelectorAll("[role='status']")).toHaveLength(1);
        await act(async () => finish({ kind: "couldNotLoad" }));
    });

    it("says an unknown postcode may be too new, with no topic and never that it does not exist (AREA-57)", async () => {
        setHash("#postcode=NB9%209ZZ");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("We don't know this postcode yet")).toHaveLength(1));
        expect(
            paragraph("New postcodes can take a few months to reach the list we use."),
        ).toBeInTheDocument();
        expect(
            paragraph(
                "NB9 9ZZ isn't in that list. Check it against a letter or the seller's details; nothing about it has been looked up.",
            ),
        ).toBeInTheDocument();
        expect(screen.queryByText(/couldn't find that postcode/)).toBeNull();
        expect(screen.queryByText(/does not exist|doesn't exist/)).toBeNull();
        expect(screen.getByRole("button", { name: "Check another postcode" })).toBeInTheDocument();
        expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
    });

    it("shows Not yet covered with the nation for a postcode outside England (AREA-08)", async () => {
        checkPostcode.mockResolvedValue({
            kind: "answer",
            answer: { state: "notCovered", nation: "wales" },
            sample: false,
            placeName: null,
        } satisfies CheckOutcome);
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("Not yet covered")).toHaveLength(1));
        expect(
            paragraph("NB2 2AA is in Wales. Vestagraph covers England only for now."),
        ).toBeInTheDocument();
        expect(
            paragraph("We don't show results here rather than show the wrong rules or sources."),
        ).toBeInTheDocument();
        expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
    });

    it("shows Couldn't load this with Try again, never not found (AREA-19)", async () => {
        checkPostcode.mockResolvedValueOnce({ kind: "couldNotLoad" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("Couldn't load this")).toHaveLength(1));
        expect(
            paragraph(
                "The request to our service failed, so we can't say anything about this postcode yet.",
            ),
        ).toBeInTheDocument();
        expect(paragraph("Nothing here is a result, and nothing was saved.")).toBeInTheDocument();
        expect(screen.queryByText("We don't know this postcode yet")).toBeNull();
        checkPostcode.mockResolvedValueOnce({
            kind: "answer",
            answer: { state: "notFound" },
            sample: false,
            placeName: null,
        });
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(inPage("We don't know this postcode yet")).toHaveLength(1));
    });

    it("shows one plain line for the closed check, keeps the form and offers the sample", async () => {
        checkPostcode.mockResolvedValue({ kind: "closed" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() =>
            expect(inPage("Checking a new postcode is not available yet.")).toHaveLength(1),
        );
        // One plain line and its action: no cause or reassurance paragraph.
        expect(document.querySelectorAll("section p")).toHaveLength(0);
        expect(screen.getByLabelText("Postcode")).toBeInTheDocument();
        expect(screen.queryByText("Couldn't load this")).toBeNull();
        expect(screen.getByRole("link", { name: "Try a sample" })).toHaveAttribute(
            "href",
            "#sample",
        );
    });

    it("shows the format message for an incomplete postcode in the fragment and searches nothing (SHARE-07)", async () => {
        setHash("#postcode=nb1%204x");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("Enter a full postcode, like NB1 4XY.")).toBeInTheDocument();
        expect(checkPostcode).not.toHaveBeenCalled();
    });

    it("sets the fragment to the tidy postcode when a complete one is submitted (AREA-03)", () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        fireEvent.change(screen.getByLabelText("Postcode"), { target: { value: " nb1  4xy " } });
        fireEvent.submit(screen.getByRole("search"));
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
    });

    it("shows the message for an incomplete postcode, sends nothing and keeps focus in the field (AREA-04)", () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        const field = screen.getByLabelText("Postcode");
        fireEvent.change(field, { target: { value: "NB1 4X" } });
        fireEvent.submit(screen.getByRole("search"));
        expect(screen.getByText("Enter a full postcode, like NB1 4XY.")).toBeInTheDocument();
        expect(field).toHaveFocus();
        expect(window.location.hash).toBe("");
        expect(checkPostcode).not.toHaveBeenCalled();
    });

    it("never puts the postcode in the page title", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        expect(document.title).not.toMatch(/NB1|4XY/);
    });

    it("says it is offline, keeps the result and offers Try again (AREA-30)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        const online = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
        act(() => {
            window.dispatchEvent(new Event("offline"));
        });
        expect(inPage("You're offline")).toHaveLength(1);
        expect(paragraph("This device has no internet connection.")).toBeInTheDocument();
        expect(
            paragraph("Results already on screen stay; new checks wait until you're back online."),
        ).toBeInTheDocument();
        expect(screen.getByText("Sample data: a made-up town")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
        online.mockReturnValue(true);
        act(() => {
            window.dispatchEvent(new Event("online"));
        });
        await waitFor(() => expect(screen.queryByText("You're offline")).toBeNull());
    });
});

describe("AreaCheck focus, status line and layout", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
    });
    afterEach(() => {
        window.location.hash = "";
    });

    const answer = (value: object): CheckOutcome =>
        ({ kind: "answer", answer: value, sample: false, placeName: null }) as CheckOutcome;

    it("moves focus to the Checking line while loading", async () => {
        checkPostcode.mockReturnValue(new Promise(() => {}));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(document.activeElement?.textContent).toBe("Checking NB2 2AA…"));
        expect(document.activeElement).toHaveAttribute("tabindex", "-1");
    });

    it.each<[string, CheckOutcome, string]>([
        ["not found", answer({ state: "notFound" }), "We don't know this postcode yet"],
        ["not covered", answer({ state: "notCovered", nation: "wales" }), "Not yet covered"],
        ["couldn't load", { kind: "couldNotLoad" }, "Couldn't load this"],
        ["closed", { kind: "closed" }, "Checking a new postcode is not available yet."],
    ])("moves focus to the heading of the %s state", async (_name, outcome, title) => {
        checkPostcode.mockResolvedValue(outcome);
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(document.activeElement?.textContent).toBe(title));
        expect(document.activeElement?.tagName).toBe("H2");
    });

    it("moves focus to the postcode heading of a found result", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(document.activeElement?.textContent).toBe("NB1 4XY"));
        expect(document.activeElement?.tagName).toBe("H1");
    });

    it("moves focus on from a Try again button that goes away", async () => {
        checkPostcode.mockResolvedValueOnce({ kind: "couldNotLoad" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        const button = await screen.findByRole("button", { name: "Try again" });
        checkPostcode.mockResolvedValueOnce(answer({ state: "notFound" }));
        fireEvent.click(button);
        await waitFor(() =>
            expect(document.activeElement?.textContent).toBe("We don't know this postcode yet"),
        );
    });

    it("does not move focus for the idle form", () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(document.activeElement).toBe(document.body);
    });

    it("keeps one status line that says what each state is", async () => {
        checkPostcode.mockReturnValueOnce(
            new Promise((done) => setTimeout(() => done({ kind: "couldNotLoad" }), 0)),
        );
        setHash("#postcode=NB2%202AA");
        const { container } = render(<AreaCheck registry={registry} samples={samples} />);
        const status = screen.getByRole("status");
        expect(status).toHaveTextContent("Checking NB2 2AA…");
        expect(getComputedStyle(status).display).not.toBe("contents");
        await waitFor(() => expect(status).toHaveTextContent("Couldn't load this"));
        expect(container.querySelectorAll("[role='status']")).toHaveLength(1);
        expect(container.querySelector("[aria-live]")).toBeNull();
    });

    it("says 'Result for <postcode>' in the status line for a found result", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() =>
            // The page's status line is the first; the Share button keeps its own for "Link copied".
            expect(screen.getAllByRole("status")[0]).toHaveTextContent("Result for NB1 4XY"),
        );
    });

    it("puts the form above the notice for couldn't load, not covered and offline", async () => {
        checkPostcode.mockResolvedValue({ kind: "couldNotLoad" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("Couldn't load this")).toHaveLength(1));
        const form = screen.getByRole("search");
        const notice = inPage("Couldn't load this")[0] as HTMLElement;
        expect(
            form.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("puts the notice above the form for not found, as the board draws it", async () => {
        setHash("#postcode=NB9%209ZZ");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("We don't know this postcode yet")).toHaveLength(1));
        const form = screen.getByRole("search");
        const notice = inPage("We don't know this postcode yet")[0] as HTMLElement;
        expect(
            notice.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("shows the nation of the answer in the header", async () => {
        const sample = sampleAnswer("NB1 4XY");
        if (sample?.state !== "found") throw new Error("NB1 4XY is not found");
        checkPostcode.mockResolvedValue(answer({ ...sample, postcode: "NB2 2AA" }));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("England")).toBeInTheDocument();
    });

    // #682 (WCAG 2.2 1.4.10 Reflow): the postcode may wrap at its space when the screen cannot hold it (320 px with large
    // text). It stays on one line at normal sizes: focus-and-reflow.spec.ts checks that in the browser at 390 px.
    it("lets the postcode heading wrap when the screen cannot hold it", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        const heading = await screen.findByRole("heading", { name: "NB1 4XY" });
        expect(heading.className).not.toContain("whitespace-nowrap");
    });

    it("checks again when the same postcode is submitted again", async () => {
        checkPostcode.mockResolvedValue(answer({ state: "notFound" }));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(inPage("We don't know this postcode yet")).toHaveLength(1));
        expect(checkPostcode).toHaveBeenCalledTimes(1);
        fireEvent.submit(screen.getByRole("search"));
        await waitFor(() => expect(checkPostcode).toHaveBeenCalledTimes(2));
    });

    it("shows nothing but the status line until the fragment has been read", () => {
        const html = renderToString(<AreaCheck registry={registry} samples={samples} />);
        expect(html).not.toContain("Postcode");
        expect(html).toContain('role="status"');
    });
});

describe("AreaCheck: the real-data answer states (batch 3, F1)", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
        document.title = "Check an area";
    });
    afterEach(() => {
        window.location.hash = "";
    });

    const answerOf = (answer: object): CheckOutcome => ({
        kind: "answer",
        answer: answer as never,
        sample: false,
        placeName: null,
    });
    const heading = (name: string) => screen.findByRole("heading", { level: 2, name });

    it("draws the retired card with the month and year from the answer, and one action (AREA-54)", async () => {
        checkPostcode.mockResolvedValue(answerOf({ state: "retired", retiredOn: "2024-03" }));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        const title = await heading("This postcode is no longer in use");
        expect(paragraph("NB2 2AA was retired in March 2024.")).toBeInTheDocument();
        expect(
            paragraph(
                "The postcode list we use says it stopped being used then, so nothing about it has been looked up. A home that had it may now have a different postcode.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Check another postcode" })).toBeInTheDocument();
        expect(screen.queryByText(/couldn't find that postcode/)).toBeNull();
        expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
        await waitFor(() => expect(title).toHaveFocus());
    });

    it("never reads a retired postcode as not found or not known", async () => {
        checkPostcode.mockResolvedValue(answerOf({ state: "retired", retiredOn: "2019-11" }));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await heading("This postcode is no longer in use");
        expect(screen.getByText(/November 2019/)).toBeInTheDocument();
        expect(screen.queryByText("We don't know this postcode yet")).toBeNull();
    });

    it("draws the no-location card: no distances, no nearby places, one action (AREA-56)", async () => {
        checkPostcode.mockResolvedValue(answerOf({ state: "noLocation" }));
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        const title = await heading("We can't place this postcode on a map");
        expect(
            paragraph(
                "NB2 2AA is in the postcode list we use, but the list gives it no exact location. This is mostly true of PO Box postcodes, which are not homes.",
            ),
        ).toBeInTheDocument();
        expect(
            paragraph(
                "We don't show distances or nearby places rather than measure them from the wrong spot.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Check another postcode" })).toBeInTheDocument();
        expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
        await waitFor(() => expect(title).toHaveFocus());
    });

    it.each([
        ["channel-islands", "the Channel Islands"],
        ["isle-of-man", "the Isle of Man"],
    ] as const)(
        "crown-dependency card names the place from the answer: %s (AREA-55)",
        async (place, words) => {
            checkPostcode.mockResolvedValue(
                answerOf({ state: "notCovered", nation: "crown-dependency", place }),
            );
            setHash("#postcode=NB2%202AA");
            render(<AreaCheck registry={registry} samples={samples} />);
            const title = await heading("Not yet covered");
            expect(
                paragraph(`NB2 2AA is in ${words}. Vestagraph covers England only for now.`),
            ).toBeInTheDocument();
            expect(
                paragraph(
                    "We don't show results here rather than show the wrong rules or sources.",
                ),
            ).toBeInTheDocument();
            expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
            await waitFor(() => expect(title).toHaveFocus());
        },
    );

    it("says the postcode service is down, that nothing is wrong with the postcode, and offers Try again (AREA-28)", async () => {
        checkPostcode.mockResolvedValueOnce({ kind: "lookupUnavailable" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        const title = await heading("We can't look up postcodes right now");
        expect(paragraph("The postcode lookup we use isn't answering.")).toBeInTheDocument();
        expect(paragraph("Your postcode isn't wrong; this is on our side.")).toBeInTheDocument();
        expect(screen.queryByText(/couldn't find that postcode/)).toBeNull();
        expect(screen.queryByText("We don't know this postcode yet")).toBeNull();
        expect(screen.queryByText("Couldn't load this")).toBeNull();
        await waitFor(() => expect(title).toHaveFocus());
        checkPostcode.mockResolvedValueOnce(answerOf({ state: "notFound" }));
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await heading("We don't know this postcode yet");
    });

    it("shows the form's own inline message when the API refuses the text as not a postcode (AREA-04)", async () => {
        checkPostcode.mockResolvedValue({ kind: "invalid" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() =>
            expect(screen.getByText("Enter a full postcode, like NB1 4XY.")).toBeInTheDocument(),
        );
        expect(screen.queryByText("Couldn't load this")).toBeNull();
        // A search was made, so the form must not say that nothing is searched until the postcode is complete.
        expect(screen.queryByText(/Nothing is searched/)).toBeNull();
        // Focus is in the field (the "Checking" line that held it went away), and the status line says what happened.
        await waitFor(() => expect(screen.getByLabelText("Postcode")).toHaveFocus());
        expect(screen.getByRole("status")).toHaveTextContent("Enter a full postcode");
    });

    it.each([
        ["retired", { state: "retired", retiredOn: "2024-03" }],
        ["no-location", { state: "noLocation" }],
        ["too-new", { state: "notFound" }],
    ])(
        "draws the %s card as its board does: heading and lines, the form, then a filled Check another postcode button",
        async (_name, body) => {
            checkPostcode.mockResolvedValue(answerOf(body));
            setHash("#postcode=NB2%202AA");
            render(<AreaCheck registry={registry} samples={samples} />);
            const title = await screen.findByRole("heading", { level: 2 });
            const form = screen.getByRole("search");
            const button = screen.getByRole("button", { name: "Check another postcode" });
            const follows = (a: Node, b: Node) =>
                Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
            expect(follows(title, form)).toBe(true);
            expect(follows(form, button)).toBe(true);
            expect(button.className).toMatch(/btn-primary/);
            // The button is straight under the form, as the board draws it; the shared "Remember postcodes" panel comes after it.
            const remember = screen.getByText("Remember postcodes on this device");
            expect(follows(button, remember)).toBe(true);
            expect(button.previousElementSibling).toBe(form);
        },
    );
});
