import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { CheckOutcome } from "@/lib/area/check";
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

describe("AreaCheck", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
        document.title = "Check an area";
    });
    afterEach(() => {
        window.location.hash = "";
    });

    it("shows only the form when there is no fragment", () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(screen.getByLabelText("Postcode")).toBeInTheDocument();
        expect(screen.queryByText("Sample data")).toBeNull();
    });

    it("answers #sample from the bundled copies, labelled Sample data, with the topic names (LAND-04)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("Sample data")).toBeInTheDocument();
        expect(screen.getByText("NB1 4XY")).toBeInTheDocument();
        expect(screen.getByText(/Northbridge \(synthetic\)/)).toBeInTheDocument();
        for (const topic of registry.topics.slice(0, 3)) {
            expect(screen.getAllByText(topic.name).length).toBeGreaterThan(0);
        }
        expect(screen.getByRole("link", { name: "← Check another postcode" })).toBeInTheDocument();
    });

    it("shows no Ask about this area, Compare, priorities or Print on a result (FE-105)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data");
        for (const name of [/Ask about this area/, /Compare/, /priorities/i, /Print/]) {
            expect(screen.queryByText(name)).toBeNull();
        }
    });

    it("shows one skeleton per topic while loading, and no empty topic (AREA-06)", async () => {
        let finish!: (outcome: CheckOutcome) => void;
        checkPostcode.mockReturnValue(new Promise((done) => (finish = done)));
        setHash("#postcode=NB2%202AA");
        const { container } = render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("Checking NB2 2AA…")).toBeInTheDocument();
        expect(container.querySelectorAll("[data-skeleton]")).toHaveLength(registry.topics.length);
        await act(async () => finish({ kind: "couldNotLoad" }));
    });

    it("shows not found for a postcode the sample data does not know, with no topic (AREA-05)", async () => {
        setHash("#postcode=NB9%209ZZ");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("We couldn't find that postcode")).toBeInTheDocument();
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
        expect(await screen.findByText("Not yet covered")).toBeInTheDocument();
        expect(
            screen.getByText("NB2 2AA is in Wales. Vestagraph covers England only for now."),
        ).toBeInTheDocument();
        expect(screen.queryByText(registry.topics[0]?.name ?? "")).toBeNull();
    });

    it("shows Couldn't load this with Try again, never not found (AREA-19)", async () => {
        checkPostcode.mockResolvedValueOnce({ kind: "couldNotLoad" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText("Couldn't load this")).toBeInTheDocument();
        expect(screen.queryByText("We couldn't find that postcode")).toBeNull();
        checkPostcode.mockResolvedValueOnce({
            kind: "answer",
            answer: { state: "notFound" },
            sample: false,
            placeName: null,
        });
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByText("We couldn't find that postcode")).toBeInTheDocument();
    });

    it("shows one plain line for the closed check, keeps the form and offers the sample", async () => {
        checkPostcode.mockResolvedValue({ kind: "closed" });
        setHash("#postcode=NB2%202AA");
        render(<AreaCheck registry={registry} samples={samples} />);
        expect(await screen.findByText(/not available yet/i)).toBeInTheDocument();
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
        await screen.findByText("Sample data");
        expect(document.title).not.toMatch(/NB1|4XY/);
    });

    it("says it is offline, keeps the result and offers Try again (AREA-30)", async () => {
        setHash("#sample");
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data");
        const online = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
        act(() => {
            window.dispatchEvent(new Event("offline"));
        });
        expect(screen.getByText("You're offline")).toBeInTheDocument();
        expect(screen.getByText("Sample data")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
        online.mockReturnValue(true);
        act(() => {
            window.dispatchEvent(new Event("online"));
        });
        await waitFor(() => expect(screen.queryByText("You're offline")).toBeNull());
    });
});
