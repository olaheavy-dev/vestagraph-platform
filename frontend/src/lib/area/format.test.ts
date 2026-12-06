import { compareMetres, formatMoney, formatPence, levelLine, monthYear, tidy } from "./format";

describe("tidy", () => {
    it("drops the sample data's own tags, which the Sample data label already says", () => {
        expect(tidy("Class 2 (synthetic example)")).toBe("Class 2");
        expect(tidy("Medium (to confirm from the download)")).toBe("Medium");
        expect(tidy("Mill Court bus stop (synthetic)")).toBe("Mill Court bus stop");
    });
    it("leaves other text as written", () => {
        expect(tidy("Rivers and sea")).toBe("Rivers and sea");
        expect(tidy("Application (synthetic test text)")).toBe(
            "Application (synthetic test text)",
        );
    });
});

describe("formatMoney", () => {
    it("shows whole pounds with a thousands comma and no pence", () => {
        expect(formatMoney("1440.00")).toBe("£1,440");
        expect(formatMoney("4320")).toBe("£4,320");
    });
    it("keeps pence when they are not .00, never rounding", () => {
        expect(formatMoney("1389.60")).toBe("£1,389.60");
        expect(formatMoney("1387.5")).toBe("£1,387.50");
        expect(formatMoney("1234567.05")).toBe("£1,234,567.05");
    });
    it("reads text that is not an amount as Not known", () => {
        expect(formatMoney("")).toBe("Not known");
        expect(formatMoney("abc")).toBe("Not known");
    });
});

describe("formatPence", () => {
    it("formats with integer arithmetic", () => {
        expect(formatPence(17800000)).toBe("£178,000");
        expect(formatPence(18400050)).toBe("£184,000.50");
        expect(formatPence(5)).toBe("£0.05");
    });
});

describe("compareMetres", () => {
    it("compares as numbers, not as text", () => {
        expect(compareMetres(1300, "450.5")).toBeGreaterThan(0);
        expect(compareMetres("450", "1300")).toBeLessThan(0);
        expect(compareMetres("450.50", 450.5)).toBe(0);
        expect(compareMetres("0.30000000000000004", "0.3")).toBeGreaterThan(0);
    });
});

describe("monthYear", () => {
    it("names the month", () => {
        expect(monthYear("2026-07")).toBe("July 2026");
        expect(monthYear("2026-01")).toBe("January 2026");
    });
    it("keeps text that is not a month as written", () => {
        expect(monthYear("2026")).toBe("2026");
    });
});

describe("levelLine", () => {
    it("words every level of the bundled data (DA-14)", () => {
        expect(levelLine({ kind: "from-postcode-centre" })).toBe("From the postcode centre");
        expect(levelLine({ kind: "postcode" })).toBe("This postcode");
        expect(
            levelLine({ kind: "neighbourhood", areaName: "Northbridge Central 003 (synthetic)" }),
        ).toBe("Neighbourhood: Northbridge Central 003");
        expect(levelLine({ kind: "local-authority", areaName: "Northbridge (synthetic)" })).toBe(
            "Council area: Northbridge",
        );
        expect(levelLine({ kind: "grid-square", sideMetres: 1000 })).toBe(
            "The 1 km square around this postcode",
        );
        expect(levelLine({ kind: "radius", radiusMetres: 1609.344 })).toBe("Within 1 mile");
        expect(levelLine({ kind: "radius", radiusMetres: 500 })).toBe(
            "Within 500 m of the postcode centre",
        );
    });
    it("returns null for a level it has no words for", () => {
        expect(levelLine({ kind: "named-place" })).toBeNull();
        expect(levelLine({ kind: "grid-square", sideMetres: 5000 })).toBeNull();
        expect(levelLine({ kind: "radius", radiusMetres: 123 })).toBeNull();
    });
});
