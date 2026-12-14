import { normaliseNumber } from "./number";

// ENERGY-04 to ENERGY-07: a certificate number is 20 digits once spaces and dashes are taken out; it is written in five groups of four.
describe("normaliseNumber", () => {
    it("test_normaliseNumber_dashes_givesTheNumberInGroups", () => {
        expect(normaliseNumber("0000-0000-0000-0000-0001")).toBe("0000-0000-0000-0000-0001");
    });

    it("test_normaliseNumber_spacesInPlaceOfDashes_givesTheSameNumber", () => {
        expect(normaliseNumber(" 0000 0000 0000 0000 0001 ")).toBe("0000-0000-0000-0000-0001");
    });

    it("test_normaliseNumber_twentyDigitsRunTogether_givesTheNumberInGroups", () => {
        expect(normaliseNumber("12345678901234567890")).toBe("1234-5678-9012-3456-7890");
    });

    it.each([
        ["19 digits", "1234567890123456789"],
        ["21 digits", "123456789012345678901"],
        ["a letter", "0000-0000-0000-0000-000A"],
        ["nothing", ""],
        ["only dashes", "----"],
        ["another separator", "0000.0000.0000.0000.0001"],
    ])("test_normaliseNumber_%s_isRejected", (_name, input) => {
        expect(normaliseNumber(input)).toBeNull();
    });
});
