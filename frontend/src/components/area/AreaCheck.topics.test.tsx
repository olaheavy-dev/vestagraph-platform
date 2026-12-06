import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { SampleSet, TopicRegistry } from "@/lib/area/types";
import { AreaCheck } from "./AreaCheck";

const registry = pilotTopics as unknown as TopicRegistry;
const samples: SampleSet = { postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" };

function phone() {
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
    afterEach(() => {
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
        expect(
            screen.getByRole("heading", { name: "Places near this postcode" }),
        ).toBeInTheDocument();
        fireEvent.click(topicButton("Flood"));
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=flood");
        const panel = await screen.findByRole("complementary", { name: "Flood" });
        expect(within(panel).getByRole("heading", { level: 2, name: "Flood" })).toHaveFocus();
        expect(screen.queryByRole("heading", { name: "Places near this postcode" })).toBeNull();
        expect(screen.queryByRole("dialog")).toBeNull();
        // The result is still there: the check was not run again.
        expect(screen.getByRole("heading", { name: "NB1 4XY" })).toBeInTheDocument();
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
        expect(
            screen.getByRole("heading", { name: "Places near this postcode" }),
        ).toBeInTheDocument();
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
        expect(
            screen.getByRole("heading", { name: "Places near this postcode" }),
        ).toBeInTheDocument();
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

    it("keeps the postcode a visitor typed when a topic opens", async () => {
        await open("#postcode=nb1%204xy");
        fireEvent.click(topicButton("Flood"));
        await screen.findByRole("complementary", { name: "Flood" });
        expect(window.location.hash).toBe("#postcode=nb1%204xy&topic=flood");
    });
});
