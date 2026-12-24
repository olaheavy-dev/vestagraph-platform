import { render, screen, within } from "@testing-library/react";
import type { PlaceView } from "@/lib/area/view";
import { RightColumn } from "./RightColumn";

// Made-up places for the bar states; the bar percents stand for the answer's (DA-48) and are drawn as they are given, never worked out.
const stamp: PlaceView["stamp"] = { name: "NaPTAN", icon: "source-stop" };
const place = (
    recordId: string,
    bar: number | null,
    overrides: Partial<PlaceView> = {},
): PlaceView => ({
    recordId,
    name: `Place ${recordId}`,
    kind: "Bus stop",
    icon: "bus",
    display: "120 m",
    walking: "2 min walk",
    stamp,
    bar,
    method: null,
    ...overrides,
});

function ledger(places: PlaceView[]) {
    render(<RightColumn postcode="NB1 4XY" places={places} />);
    return screen.getByRole("complementary", { name: "Places near NB1 4XY" });
}
const itemOf = (column: HTMLElement, name: string) =>
    within(column)
        .getAllByRole("listitem")
        .find((item) => item.textContent?.includes(name))!;
const barOf = (item: HTMLElement) => item.querySelector<HTMLElement>("[data-distance-bar]");

describe("RightColumn: the distance bars (DA-48)", () => {
    it("draws a bar whose fill width is the answer's percent", () => {
        const column = ledger([place("A", 9), place("B", 100)]);
        const a = barOf(itemOf(column, "Place A"));
        expect(a).toHaveAttribute("data-distance-bar", "9");
        expect(a?.querySelector<HTMLElement>("[data-bar-fill]")?.style.width).toBe("9%");
        expect(
            barOf(itemOf(column, "Place B"))?.querySelector<HTMLElement>("[data-bar-fill]")?.style
                .width,
        ).toBe("100%");
    });

    it("draws no bar for a place with no bar, never a bar of 0 (rule 7)", () => {
        const column = ledger([place("A", null, { display: "Not known" })]);
        expect(barOf(itemOf(column, "Place A"))).toBeNull();
    });

    it("gives a real 0% place a small visible minimum mark, distinct from no bar (founder: 'Yes, a minimum mark')", () => {
        const column = ledger([place("A", 0), place("B", null)]);
        const zero = barOf(itemOf(column, "Place A"));
        expect(zero).toHaveAttribute("data-distance-bar", "0");
        const fill = zero?.querySelector<HTMLElement>("[data-bar-fill]");
        expect(fill).toHaveAttribute("data-minimum-mark");
        expect(fill?.className).toMatch(/\bmin-w-1\b/);
        expect(barOf(itemOf(column, "Place B"))).toBeNull();
    });

    it("marks only a 0% bar as the minimum mark", () => {
        const column = ledger([place("A", 9)]);
        expect(
            barOf(itemOf(column, "Place A"))?.querySelector("[data-bar-fill]"),
        ).not.toHaveAttribute("data-minimum-mark");
    });

    it("hides the bars from screen readers, as the distance text beside them carries the value", () => {
        const column = ledger([place("A", 9)]);
        const item = itemOf(column, "Place A");
        expect(barOf(item)).toHaveAttribute("aria-hidden", "true");
        expect(item).toHaveTextContent("120 m");
    });

    it("tints each bar with its place's category colour", () => {
        const column = ledger([place("A", 50, { icon: "school" })]);
        expect(barOf(itemOf(column, "Place A"))?.querySelector("[data-bar-fill]")).toHaveAttribute(
            "data-pin",
            "schools",
        );
    });

    it("says what the bar shows only when a bar is drawn", () => {
        expect(ledger([place("A", 9)])).toHaveTextContent("The bar shows relative distance.");
    });

    it("does not say it when no place has a bar", () => {
        expect(ledger([place("A", null)])).not.toHaveTextContent("bar shows");
    });
});

describe("RightColumn: the licence line (DA-49, 6D)", () => {
    const OGL =
        "Contains public sector information licensed under the Open Government Licence v3.0.";
    it("shows each attribution line under the list, quoted as given", () => {
        render(<RightColumn postcode="NB1 4XY" places={[place("A", 9)]} attribution={[OGL]} />);
        const column = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const line = column.querySelector("[data-places-attribution]");
        expect(line).toHaveTextContent(OGL);
        expect(line?.compareDocumentPosition(within(column).getByRole("list"))).toBe(
            Node.DOCUMENT_POSITION_PRECEDING,
        );
    });

    it("shows no line when there is none (the sample)", () => {
        const column = ledger([place("A", 9)]);
        expect(column.querySelector("[data-places-attribution]")).toBeNull();
    });

    it("draws a kind from the answer in full, with 11 transport rows", () => {
        const rows = Array.from({ length: 11 }, (_, i) =>
            place(`T${i}`, i * 5, { kind: "Hail-and-ride section" }),
        );
        const column = ledger(rows);
        expect(within(column).getAllByRole("listitem")).toHaveLength(11);
        expect(within(column).getAllByText(/^Hail-and-ride section — /)).toHaveLength(11);
    });
});

// 7D: the OpenStreetMap credit (the register's attribution line for `openstreetmap-england`, 7R) and a park measured to its nearest edge.
describe("RightColumn: the OpenStreetMap credit and a place's own method (7D)", () => {
    const OSM =
        "© OpenStreetMap contributors. The data is available under the Open Database Licence (ODbL). https://www.openstreetmap.org/copyright";
    const EDGE = "to the nearest edge of the park, straight-line from the postcode centre";

    it("quotes the credit under the list, with its copyright page as a link in a new tab", () => {
        render(<RightColumn postcode="NB1 4XY" places={[place("A", 9)]} attribution={[OSM]} />);
        const column = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const line = column.querySelector("[data-places-attribution]");
        expect(line).toHaveTextContent(OSM);
        const link = within(line as HTMLElement).getByRole("link", {
            name: "https://www.openstreetmap.org/copyright",
        });
        expect(link).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });

    it("keeps a line with no address as plain text (the OGL line)", () => {
        const OGL =
            "Contains public sector information licensed under the Open Government Licence v3.0.";
        render(<RightColumn postcode="NB1 4XY" places={[place("A", 9)]} attribution={[OGL]} />);
        const line = screen
            .getByRole("complementary", { name: "Places near NB1 4XY" })
            .querySelector("[data-places-attribution]");
        expect(line).toHaveTextContent(OGL);
        expect(within(line as HTMLElement).queryByRole("link")).toBeNull();
    });

    it("says a park's own method on its row, and the caption says a place may say otherwise", () => {
        const column = ledger([
            place("P", 50, { name: "Quay Gardens", kind: "Park", method: EDGE }),
            place("A", 9),
        ]);
        expect(itemOf(column, "Quay Gardens")).toHaveTextContent(`Measured ${EDGE}`);
        expect(itemOf(column, "Place A").querySelector("[data-place-method]")).toBeNull();
        expect(column).toHaveTextContent(
            "Distances are straight-line from the postcode centre unless a place says otherwise",
        );
    });

    it("keeps the caption as it was when every place is a straight line (the sample)", () => {
        const column = ledger([place("A", 9)]);
        expect(column).toHaveTextContent(
            "Nearest first. Distances are straight-line from the postcode centre; a walking time shows only where we hold one.",
        );
        expect(column.querySelector("[data-place-method]")).toBeNull();
    });
});

describe("RightColumn: the stale line (DA-54)", () => {
    // DRAFT words for the founder's wording review (B8-01); the column shows whatever the answer's records carry.
    const LINE = "This list may be out of date. NaPTAN data is from 14 December 2026.";
    it("shows the answer's stale line once, under the list", () => {
        render(<RightColumn postcode="NB1 4XY" places={[place("A", 9)]} stale={[LINE]} />);
        const column = screen.getByRole("complementary", { name: "Places near NB1 4XY" });
        const lines = column.querySelectorAll("[data-places-stale]");
        expect(lines).toHaveLength(1);
        expect(lines[0]).toHaveTextContent(LINE);
        expect(lines[0]?.compareDocumentPosition(within(column).getByRole("list"))).toBe(
            Node.DOCUMENT_POSITION_PRECEDING,
        );
    });

    it("shows no stale line when no source is late", () => {
        const column = ledger([place("A", 9)]);
        expect(column.querySelector("[data-places-stale]")).toBeNull();
    });
});
