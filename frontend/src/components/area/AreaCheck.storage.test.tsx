import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import pilotTopics from "@/lib/generated/pilot-topics.json";
import type { CheckOutcome } from "@/lib/area/check";
import { sampleAnswer } from "@/lib/area/sample-answers";
import type { SampleSet, TopicRegistry } from "@/lib/area/types";
import { RECENT_KEY } from "@/lib/recent-postcodes";
import { AreaCheck } from "./AreaCheck";

// The area check's answer names its records (ids like "NB1-4XY-AREA-AMENITY-6"); an id carries the postcode, so none may reach the
// device's storage or a link the page makes (design, "Reports": nothing stores record ids between visits; decision 0014).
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

function everything(storage: Storage): string {
    return Array.from({ length: storage.length }, (_, index) => {
        const key = storage.key(index) ?? "";
        return `${key}=${storage.getItem(key) ?? ""}`;
    }).join("\n");
}

describe("AreaCheck: record ids stay off the device and out of links", () => {
    beforeEach(() => {
        checkPostcode.mockReset();
        window.localStorage.clear();
        window.sessionStorage.clear();
        // Recent postcodes is on, so the found postcode is written (the one thing the page may keep).
        window.localStorage.setItem(RECENT_KEY, JSON.stringify({ version: 1, entries: [] }));
    });
    afterEach(() => {
        window.location.hash = "";
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    });

    it("no record id written to storage or share link", async () => {
        const answer = sampleAnswer("NB7 1RR");
        if (answer?.state !== "found") throw new Error("NB7 1RR is not found");
        const real = { ...answer, postcode: "NB2 2AA" };
        checkPostcode.mockResolvedValue({
            kind: "answer",
            answer: real,
            sample: false,
            placeName: null,
        } satisfies CheckOutcome);
        const share = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "share", { value: share, configurable: true });
        window.location.hash = "#postcode=NB2%202AA";
        render(<AreaCheck registry={registry} samples={samples} />);
        await screen.findByRole("heading", { level: 1, name: "NB2 2AA" });
        await waitFor(() => expect(window.localStorage.getItem(RECENT_KEY)).toContain("NB2 2AA"));
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
        // Open a topic: its sheet adds &topic=<key> to the address and draws fact and gap cards with their actions.
        fireEvent.click(
            screen.getAllByRole("button", { name: /Everyday places/ })[0] as HTMLElement,
        );
        await screen.findByRole("dialog");
        expect(window.location.hash).toContain("topic=");

        const ids = answer.records.map((record) => record.id);
        expect(ids.length).toBeGreaterThan(5);
        const stored = `${everything(window.localStorage)}\n${everything(window.sessionStorage)}`;
        const shared = JSON.stringify(share.mock.calls);
        const links = Array.from(document.body.querySelectorAll("a[href]"))
            .map((link) => link.getAttribute("href"))
            .join("\n");
        for (const id of ids) {
            expect(stored, `storage holds ${id}`).not.toContain(id);
            expect(shared, `the share link holds ${id}`).not.toContain(id);
            expect(links, `a link holds ${id}`).not.toContain(id);
            expect(window.location.href, `the address holds ${id}`).not.toContain(id);
        }
        // What is kept is the postcode alone.
        expect(stored).toContain("NB2 2AA");
        expect(stored).not.toMatch(/AREA-/);
    });
});
