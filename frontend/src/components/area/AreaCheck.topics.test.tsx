import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { SampleSet, TopicRegistry } from "@/lib/area/types";
import { AreaCheck } from "./AreaCheck";

const registry = pilotTopics as unknown as TopicRegistry;
const samples: SampleSet = { postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" };

function width(pixels: number) {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: pixels });
}
function phone() {
    width(390);
    // useIsPhone and the panel layout read matchMedia: a stub that never matches is a phone, none at all is a desktop.
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
}

async function open(hash: string) {
    window.location.hash = hash;
    const view = render(<AreaCheck registry={registry} samples={samples} />);
    await screen.findByRole("heading", { name: hash.includes("NB7") ? "NB7 1RR" : "NB1 4XY" });
    return view;
}
const topicButton = (name: string) =>
    within(screen.getByRole("region", { name: "Topics" })).getByRole("button", { name });

describe("AreaCheck: topic details (TOPIC-02, TOPIC-03, TOPIC-15, TOPIC-16)", () => {
    beforeEach(() => width(1440));
    afterEach(() => {
        width(1024);
        document.documentElement.style.fontSize = "";
        // @ts-expect-error back to jsdom's default
        delete window.matchMedia;
        window.location.hash = "";
    });

    it("gives every topic row a button and a chevron now that it opens something", async () => {
        await open("#postcode=NB1%204XY");
        const rows = within(screen.getByRole("region", { name: "Topics" })).getAllByRole(
            "listitem",
        );
        const topLevel = rows.filter((row) => row.id.startsWith("topic-"));
        expect(topLevel.length).toBeGreaterThan(10);
        for (const row of topLevel) {
            expect(within(row).getAllByRole("button")).toHaveLength(1);
            expect(
                row.querySelector("svg[data-icon='chevron-right'], [data-chevron]"),
            ).not.toBeNull();
        }
    });

    it("on desktop a panel opens in place of the right column, with its own link (TOPIC-03, TOPIC-16)", async () => {
        await open("#postcode=NB1%204XY");
        expect(screen.getByRole("heading", { name: "Places near NB1 4XY" })).toBeInTheDocument();
        fireEvent.click(topicButton("Flood"));
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=flood");
        const panel = await screen.findByRole("complementary", { name: "Flood" });
        expect(within(panel).getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus();
        expect(screen.queryByRole("heading", { name: "Places near NB1 4XY" })).toBeNull();
        expect(screen.queryByRole("dialog")).toBeNull();
        // The result is still there: the check was not run again.
        expect(screen.getByRole("heading", { name: "NB1 4XY" })).toBeInTheDocument();
    });

    it("keeps the panel in view while the page scrolls, with its own scroll (P2-3)", async () => {
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Flood"));
        const panel = await screen.findByRole("complementary", { name: "Flood" });
        const sticky = panel.closest(".sticky") as HTMLElement;
        expect(sticky).not.toBeNull();
        expect(sticky.className).toContain("top-4");
        // Its column fills the grid row, so the sticky wrapper has room to stay put (Codex P2 on #499; the e2e TOPIC-16 step scrolls).
        expect((sticky.parentElement as HTMLElement).className).toContain("self-stretch");
        // Remember postcodes is not taken away while the panel is open: it moves under How we got this (v3, #585).
        const remember = screen.getByRole("region", { name: "Remember postcodes on this device" });
        expect(sticky.parentElement).not.toContainElement(remember);
        expect(
            screen
                .getByRole("region", { name: "How we got this" })
                .compareDocumentPosition(remember) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(panel.className).toContain("max-h-[calc(100dvh-2rem)]");
    });

    it("only one topic is open at a time (FE-26)", async () => {
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Flood"));
        await screen.findByRole("complementary", { name: "Flood" });
        fireEvent.click(topicButton("Recorded crime"));
        await screen.findByRole("complementary", { name: "Recorded crime" });
        expect(screen.queryByRole("complementary", { name: "Flood" })).toBeNull();
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=crime");
    });

    it("Escape closes the panel and focus returns to the row that opened it (TOPIC-15)", async () => {
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Flood"));
        await screen.findByRole("complementary", { name: "Flood" });
        fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
        await waitFor(() =>
            expect(screen.queryByRole("complementary", { name: "Flood" })).toBeNull(),
        );
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
        await waitFor(() => expect(topicButton("Flood")).toHaveFocus());
        expect(screen.getByRole("heading", { name: "Places near NB1 4XY" })).toBeInTheDocument();
    });

    it("the browser's Back closes the topic (TOPIC-15)", async () => {
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Flood"));
        await screen.findByRole("complementary", { name: "Flood" });
        act(() => window.history.back());
        await waitFor(() =>
            expect(screen.queryByRole("complementary", { name: "Flood" })).toBeNull(),
        );
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
    });

    it("a link that names a topic opens it, and a link that names an unknown topic opens nothing (TOPIC-16)", async () => {
        await open("#postcode=NB1%204XY&topic=crime");
        expect(
            await screen.findByRole("complementary", { name: "Recorded crime" }),
        ).toBeInTheDocument();
        window.location.hash = "#postcode=NB1%204XY&topic=not-a-topic";
        await waitFor(() =>
            expect(screen.queryByRole("complementary", { name: "Recorded crime" })).toBeNull(),
        );
        // Nothing opened: the places stay in the right column.
        expect(screen.getByRole("heading", { name: "Places near NB1 4XY" })).toBeInTheDocument();
    });

    it("on a phone a topic opens as a bottom sheet with Close, and Close returns focus to the row (TOPIC-02, TOPIC-15)", async () => {
        phone();
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Schools"));
        const sheet = await screen.findByRole("dialog", { name: "Schools" });
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=schools");
        fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await waitFor(() => expect(topicButton("Schools")).toHaveFocus());
    });

    it("on a phone Escape closes the sheet", async () => {
        phone();
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Schools"));
        const sheet = await screen.findByRole("dialog", { name: "Schools" });
        fireEvent.keyDown(sheet, { key: "Escape" });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await waitFor(() => expect(topicButton("Schools")).toHaveFocus());
    });

    it("each item of a count's list opens its topic (GLANCE-07)", async () => {
        await open("#postcode=NB1%204XY");
        const glance = screen.getByRole("region", { name: "At a glance" });
        fireEvent.click(within(glance).getByRole("button", { name: /16 found/ }));
        const list = await screen.findByRole("region", { name: "Topics with facts" });
        const link = within(list).getByRole("link", { name: "Schools" });
        fireEvent.click(link);
        expect(await screen.findByRole("complementary", { name: "Schools" })).toBeInTheDocument();
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=schools");
    });

    it("a question to ask opens the topic it belongs to (GLANCE-07)", async () => {
        await open("#postcode=NB1%204XY");
        const glance = screen.getByRole("region", { name: "At a glance" });
        fireEvent.click(within(glance).getByRole("button", { name: /Questions to ask: 1/ }));
        const list = await screen.findByRole("region", { name: "Questions to ask" });
        fireEvent.click(within(list).getByRole("link", { name: /childcare provider/ }));
        expect(
            await screen.findByRole("complementary", { name: "Everyday places" }),
        ).toBeInTheDocument();
    });

    it("hands each fact and gap to renderFactAction (the Report a problem slot, C2)", async () => {
        window.location.hash = "#postcode=NB7%201RR&topic=flood";
        render(
            <AreaCheck
                registry={registry}
                samples={samples}
                renderFactAction={(fact) => <span>report {fact.recordId}</span>}
            />,
        );
        const panel = await screen.findByRole("complementary", { name: "Flood" });
        expect(
            within(panel).getByText("report NB7-1RR-AREA-FLOOD-RISK-POSTCODE-1"),
        ).toBeInTheDocument();
    });

    it("opens as a sheet at 1280 px with Large text, where the right column is still hidden (P1)", async () => {
        width(1280);
        document.documentElement.style.fontSize = "19px";
        await open("#postcode=NB1%204XY");
        fireEvent.click(topicButton("Flood"));
        expect(await screen.findByRole("dialog", { name: "Flood" })).toBeInTheDocument();
        expect(screen.queryByRole("complementary", { name: "Flood" })).toBeNull();
    });

    it("moves focus to the panel's heading, not the page's, when the link names a topic (P3-4)", async () => {
        await open("#postcode=NB1%204XY&topic=flood");
        const panel = await screen.findByRole("complementary", { name: "Flood" });
        await waitFor(() =>
            expect(within(panel).getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus(),
        );
        // And it stays there: the found-state focus effect does not take it back.
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(within(panel).getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus();
    });

    it("makes each row's button a 44 px target on its own, not only through the row's click area", async () => {
        await open("#postcode=NB1%204XY");
        const buttons = within(screen.getByRole("region", { name: "Topics" })).getAllByRole(
            "button",
        );
        expect(buttons.length).toBeGreaterThan(10);
        for (const button of buttons) {
            expect(button.className).toContain("min-h-11");
            expect(button.className).toContain("min-w-11");
        }
    });

    it("keeps each row's source stamps above the row's click area, so their text can be selected (P3-5)", async () => {
        await open("#postcode=NB1%204XY");
        const row = document.getElementById("topic-getting-around") as HTMLElement;
        const stamp = row.querySelector("[data-stamp]") as HTMLElement;
        expect(stamp.closest(".z-10")).not.toBeNull();
        for (const link of Array.from(row.querySelectorAll("a"))) {
            expect(link.closest(".z-10")).not.toBeNull();
        }
    });

    it("keeps the postcode a visitor typed when a topic opens", async () => {
        await open("#postcode=nb1%204xy");
        fireEvent.click(topicButton("Flood"));
        await screen.findByRole("complementary", { name: "Flood" });
        expect(window.location.hash).toBe("#postcode=nb1%204xy&topic=flood");
    });
});
