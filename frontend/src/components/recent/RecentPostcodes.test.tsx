import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { RECENT_KEY, type StorageLike } from "@/lib/recent-postcodes";
import { RecentPostcodes } from "./RecentPostcodes";
import { LandingRecentPostcodes } from "./LandingRecentPostcodes";
import { useRecentPostcodes } from "./useRecentPostcodes";

const TODAY = "2026-12-05";
const heading = () => screen.getByRole("heading", { name: "Remember postcodes on this device" });
const body = (entries: { postcode: string; addedOn: string }[]) =>
    JSON.stringify({ version: 1, entries });

function fake(initial?: string) {
    const data = new Map<string, string>();
    if (initial !== undefined) data.set(RECENT_KEY, initial);
    const spies = {
        getItem: vi.fn((key: string) => data.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => void data.set(key, value)),
        removeItem: vi.fn((key: string) => void data.delete(key)),
    } satisfies StorageLike;
    return { storage: () => spies, data, spies };
}

function Panel({ storage }: { storage: () => StorageLike }) {
    return <RecentPostcodes recent={useRecentPostcodes({ storage, today: () => TODAY })} />;
}

describe("RecentPostcodes", () => {
    it("reserves the panel's off-state space on the server and draws no controls, so the page does not jump when it appears (Review Focus 2)", () => {
        const html = renderToString(<LandingRecentPostcodes />);
        expect(html).toContain("data-recent-space");
        expect(html).toMatch(/min-h-/);
        expect(html).not.toMatch(/<(button|a|h2|ul)\b/);
        expect(html).not.toContain("Remember postcodes");
    });

    it("is off by default, names its consent and writes nothing (LAND-22, RECENT-01, RECENT-02)", () => {
        const { storage, spies } = fake();
        render(<Panel storage={storage} />);
        expect(screen.getByText("Remember postcodes on this device")).toBeInTheDocument();
        expect(screen.getByText("Nothing is kept while this is off.")).toBeInTheDocument();
        expect(
            screen.getByText(/It stays in this browser and is never sent to us/),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Turn on" })).toBeInTheDocument();
        expect(spies.setItem).not.toHaveBeenCalled();
    });

    it("turns on to an empty list with its words (RECENT-03, RECENT-04)", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        expect(
            screen.getByText(
                "On. Postcodes are kept until you clear them, at most 12 months, and only on this device.",
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Nothing is kept yet. Postcodes you check from now on are listed here.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
        expect(screen.queryByRole("list")).toBeNull();
    });

    it("lists postcodes newest first as links that open the result (LAND-23, RECENT-05, RECENT-06)", () => {
        const { storage } = fake(
            body([
                { postcode: "NB7 1RR", addedOn: "2026-12-04" },
                { postcode: "NB1 4XY", addedOn: "2026-12-01" },
            ]),
        );
        render(<Panel storage={storage} />);
        const links = screen.getAllByRole("link");
        expect(links.map((link) => link.textContent)).toEqual(["NB7 1RR", "NB1 4XY"]);
        expect(links[0]).toHaveAttribute("href", "/area#postcode=NB7%201RR");
        expect(
            screen.getByRole("link", { name: "Open the result for NB7 1RR" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
    });

    it("Clear deletes the list and says so, with Turn off still there (RECENT-08)", () => {
        const { storage, data } = fake(body([{ postcode: "NB7 1RR", addedOn: "2026-12-04" }]));
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(
            screen.getByText("Cleared. The list of postcodes is deleted from this device."),
        ).toBeInTheDocument();
        expect(screen.getByText("Still on, with nothing kept.")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
        expect(screen.queryByRole("link")).toBeNull();
        expect(JSON.parse(data.get(RECENT_KEY) ?? "null")).toEqual({ version: 1, entries: [] });
    });

    it("Turn off returns to the off words and deletes the key (RECENT-09)", () => {
        const { storage, data } = fake(body([]));
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
        expect(screen.getByText("Nothing is kept while this is off.")).toBeInTheDocument();
        expect(data.has(RECENT_KEY)).toBe(false);
    });

    it("shows the unavailable lines and no list when storage throws (LAND-24, RECENT-10)", () => {
        const throwing = () => {
            throw new Error("blocked");
        };
        render(<Panel storage={throwing} />);
        expect(
            screen.getByText(
                "This can’t be turned on here: your browser isn’t allowing Vestagraph to keep anything on this device.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("You can still check postcodes.")).toBeInTheDocument();
        expect(screen.queryByRole("list")).toBeNull();
        expect(screen.queryByRole("button", { name: "Turn on" })).toBeNull();
    });

    it("shows the unavailable lines when turning on fails", () => {
        const storage = () => ({
            getItem: () => null,
            setItem: () => {
                throw new DOMException("full", "QuotaExceededError");
            },
            removeItem: vi.fn(),
        });
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        expect(screen.getByText("You can still check postcodes.")).toBeInTheDocument();
    });

    it("moves focus to the panel heading after Turn on and Turn off, so it is never lost", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        expect(heading()).toHaveFocus();
        (document.activeElement as HTMLElement).blur();
        fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
        expect(heading()).toHaveFocus();
    });

    it("moves focus to the heading after Clear", () => {
        const { storage } = fake(body([{ postcode: "NB7 1RR", addedOn: "2026-12-04" }]));
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(
            screen.getByRole("heading", { name: "Remember postcodes on this device" }),
        ).toHaveFocus();
    });

    it("describes the heading by the state lines, so focus landing on it reads the new state", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        expect(heading()).toHaveAccessibleDescription("Nothing is kept while this is off.");
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        expect(heading()).toHaveAccessibleDescription(
            "On. Postcodes are kept until you clear them, at most 12 months, and only on this device. Nothing is kept yet. Postcodes you check from now on are listed here.",
        );
    });

    it("describes the heading as Cleared after Clear", () => {
        const { storage } = fake(body([{ postcode: "NB7 1RR", addedOn: "2026-12-04" }]));
        render(<Panel storage={storage} />);
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(
            screen.getByRole("heading", { name: "Remember postcodes on this device" }),
        ).toHaveAccessibleDescription(
            "Cleared. The list of postcodes is deleted from this device. Still on, with nothing kept.",
        );
    });

    it("Clear in a stale tab does not turn the setting back on (RECENT-09)", () => {
        const { storage, data } = fake(body([{ postcode: "NB7 1RR", addedOn: "2026-12-04" }]));
        render(<Panel storage={storage} />);
        data.delete(RECENT_KEY); // another tab turned it off; this tab has not heard yet
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(data.has(RECENT_KEY)).toBe(false);
        expect(screen.getByText("Nothing is kept while this is off.")).toBeInTheDocument();
    });

    it("refreshes when another tab changes the list (the storage event)", () => {
        const { storage, data } = fake(body([{ postcode: "NB7 1RR", addedOn: "2026-12-04" }]));
        render(<Panel storage={storage} />);
        expect(
            screen.getByRole("link", { name: "Open the result for NB7 1RR" }),
        ).toBeInTheDocument();
        data.delete(RECENT_KEY);
        act(() => {
            window.dispatchEvent(new StorageEvent("storage", { key: RECENT_KEY }));
        });
        expect(screen.getByText("Nothing is kept while this is off.")).toBeInTheDocument();
        expect(screen.queryByRole("link")).toBeNull();
    });

    it("keeps the board's shape: the Turn on control in the heading's row, the consent text below it, a divider above (RECENT-02)", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        const heading = screen.getByRole("heading", { name: "Remember postcodes on this device" });
        const button = screen.getByRole("button", { name: "Turn on" });
        const consent = screen.getByText(/It stays in this browser and is never sent to us/);
        const row = button.parentElement!;
        expect(row.contains(heading)).toBe(true);
        expect(row.contains(consent)).toBe(false);
        expect(
            consent.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING,
        ).toBeTruthy();
        const region = screen.getByRole("region", { name: "Remember postcodes on this device" });
        expect(region.className).toMatch(/border-t/);
        expect(region.className).not.toMatch(/surface-card/);
    });

    it("shows an On badge beside the heading once on, and not while off", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        expect(heading().parentElement).not.toHaveTextContent(/On$/);
        fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
        expect(heading().parentElement).toHaveTextContent(/On$/);
        expect(heading()).toHaveAccessibleName("Remember postcodes on this device");
    });

    it("leaves the heading its focus ring, since focus lands on it after an action", () => {
        const { storage } = fake();
        render(<Panel storage={storage} />);
        const heading = screen.getByRole("heading", { name: "Remember postcodes on this device" });
        expect(heading.className).not.toMatch(/outline-none/);
    });
});
