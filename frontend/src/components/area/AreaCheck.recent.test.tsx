import { act, render, screen, waitFor } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { CheckOutcome } from "@/lib/area/check";
import type { SampleSet, TopicRegistry } from "@/lib/area/types";
import { RECENT_KEY } from "@/lib/recent-postcodes";
import { AreaCheck } from "./AreaCheck";

// Recent postcodes on the result (ticket C1, Task 3; RECENT-01, RECENT-06, RECENT-07).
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
const outcome = (value: object): CheckOutcome =>
    ({ kind: "answer", answer: value, sample: false, placeName: null }) as CheckOutcome;
const today = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
const turnedOn = (postcodes: string[] = []) =>
    window.localStorage.setItem(
        RECENT_KEY,
        JSON.stringify({
            version: 1,
            entries: postcodes.map((postcode) => ({ postcode, addedOn: today() })),
        }),
    );
const kept = () =>
    (
        JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "null") as {
            entries: { postcode: string }[];
        } | null
    )?.entries.map((entry) => entry.postcode);

describe("AreaCheck with Recent postcodes", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
        window.localStorage.clear();
    });
    afterEach(() => {
        window.location.hash = "";
    });

    it("adds a found sample postcode once while the setting is on (RECENT-07)", async () => {
        turnedOn();
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        await waitFor(() => expect(kept()).toEqual(["NB1 4XY"]));
    });

    it("adds nothing for a postcode that is not found (RECENT-07)", async () => {
        turnedOn(["NB7 1RR"]);
        checkPostcode.mockResolvedValue(outcome({ state: "notFound" }));
        window.location.hash = "#postcode=NB9%209ZZ";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findAllByText("We don't know this postcode yet");
        expect(kept()).toEqual(["NB7 1RR"]);
    });

    it.each<[string, CheckOutcome]>([
        ["not covered", outcome({ state: "notCovered", nation: "wales" })],
        [
            "a Crown dependency",
            outcome({ state: "notCovered", nation: "crown-dependency", place: "isle-of-man" }),
        ],
        ["retired", outcome({ state: "retired", retiredOn: "2024-03" })],
        ["without a location", outcome({ state: "noLocation" })],
        ["the postcode lookup down", { kind: "lookupUnavailable" }],
        ["refused as not a postcode", { kind: "invalid" }],
        ["closed", { kind: "closed" }],
        ["a failure", { kind: "couldNotLoad" }],
    ])("adds nothing when the check is %s (RECENT-07)", async (_name, result) => {
        turnedOn(["NB7 1RR"]);
        checkPostcode.mockResolvedValue(result);
        window.location.hash = "#postcode=NB2%202AA";
        render(<AreaCheck registry={registry} samples={samples} />);
        await waitFor(() => expect(checkPostcode).toHaveBeenCalled());
        await act(async () => {});
        expect(kept()).toEqual(["NB7 1RR"]);
    });

    it("writes nothing while the setting is off (RECENT-01)", async () => {
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        expect(window.localStorage.getItem(RECENT_KEY)).toBeNull();
    });

    it("moves an earlier postcode to the top and keeps a repeat of the top one once (RECENT-05, RECENT-07)", async () => {
        turnedOn(["NB2 2AA", "NB1 4XY"]);
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        await waitFor(() => expect(kept()).toEqual(["NB1 4XY", "NB2 2AA"]));
    });

    it("shows the panel on the result, with the list as links (RECENT-06)", async () => {
        turnedOn(["NB7 1RR"]);
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        expect(screen.getByRole("link", { name: "Open the result for NB7 1RR" })).toHaveAttribute(
            "href",
            "/area#postcode=NB7%201RR",
        );
    });

    it("puts the panel straight under the Places ledger, so At a glance starts right under the header (v3 review, P1)", async () => {
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        const places = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const panel = screen.getByRole("region", { name: "Remember postcodes on this device" });
        expect(places.nextElementSibling).toBe(panel);
        const glance = screen.getByRole("region", { name: "At a glance" });
        expect(
            glance.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("puts the panel straight under the form on a state that has one (RECENT-02)", async () => {
        render(<AreaCheck registry={registry} samples={samples} />);
        const form = screen.getByLabelText("Postcode").closest("form");
        const panel = await screen.findByRole("region", {
            name: "Remember postcodes on this device",
        });
        expect(form?.nextElementSibling).toBe(panel);
    });

    it("puts the panel under the card's own button, which is straight under the form, after a not found answer (board order)", async () => {
        checkPostcode.mockResolvedValue(outcome({ state: "notFound" }));
        window.location.hash = "#postcode=NB9%209ZZ";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findAllByText("We don't know this postcode yet");
        const form = screen.getByLabelText("Postcode").closest("form");
        const panel = screen.getByRole("region", { name: "Remember postcodes on this device" });
        const button = screen.getByRole("button", { name: "Check another postcode" });
        expect(form?.nextElementSibling).toBe(button);
        expect(button.nextElementSibling).toBe(panel);
    });

    it("opens a listed postcode on the same page when the address fragment changes (RECENT-06)", async () => {
        turnedOn(["NB7 1RR"]);
        window.location.hash = "#sample";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByText("Sample data: a made-up town");
        act(() => {
            window.location.hash = "#postcode=NB7%201RR";
        });
        await waitFor(() =>
            expect(screen.getByRole("heading", { name: "NB7 1RR" })).toBeInTheDocument(),
        );
        await waitFor(() => expect(kept()).toEqual(["NB7 1RR", "NB1 4XY"]));
    });
});
