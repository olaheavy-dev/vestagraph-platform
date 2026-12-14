import {
    bracketed,
    costRange,
    labelled,
    isMissing,
    longDate,
    partName,
    pounds,
    words,
    NOT_ON_CERTIFICATE,
} from "./view";

// The energy certificate page's wording helpers. Every expected value is worked out by hand from the fixture's inputs, not from the code
// (rule 2's exception for tests): 36598 pence is £365 and 98p; 13900 pence is £139 exactly, so no pence are shown (formatPence's rule).
describe("energy certificate view helpers", () => {
    it("test_longDate_isoDate_readsDayMonthYear", () => {
        expect(longDate("2025-04-04")).toBe("4 April 2025");
        expect(longDate("2016-02-29")).toBe("29 February 2016");
    });

    it("test_longDate_notADate_readsNotOnThisCertificate", () => {
        expect(longDate("2025-13-01")).toBe(NOT_ON_CERTIFICATE);
    });

    it("test_pounds_pence_areWrittenInPoundsWithoutRounding", () => {
        expect(pounds(36598)).toBe("£365.98");
        expect(pounds(13900)).toBe("£139");
        expect(pounds(8423)).toBe("£84.23");
    });

    it("test_costRange_registerHyphen_isShownWithAnEnDash", () => {
        expect(costRange("£220 - £250")).toBe("£220 – £250");
        expect(costRange("£4,000 - £7,000")).toBe("£4,000 – £7,000");
    });

    it("test_partName_knownCode_readsItsWords", () => {
        expect(partName("main-heating")).toBe("Main heating");
        expect(partName("heating-controls")).toBe("Heating controls");
        expect(partName("walls")).toBe("Walls");
    });

    it("test_partName_codeWithNoWords_readsNotOnThisCertificate_neverTheRawCode", () => {
        expect(partName("xyz-unknown")).toBe(NOT_ON_CERTIFICATE);
    });

    it("test_words_missingObject_readsNotOnThisCertificate", () => {
        const missing = { status: "missing", text: "Not on this certificate" } as const;
        expect(isMissing(missing)).toBe(true);
        expect(words(missing)).toBe(NOT_ON_CERTIFICATE);
        expect(words("Flat")).toBe("Flat");
        expect(isMissing("Flat")).toBe(false);
    });

    it("test_labelled_labelAndText_haveASpaceAfterTheColon", () => {
        expect(labelled("Property type", NOT_ON_CERTIFICATE)).toBe(
            "Property type: Not on this certificate",
        );
    });

    it("test_bracketed_builtForm_isQuotedUnchangedWithItsLeadingSpace", () => {
        expect(`Flat${bracketed("Mid-Terrace")}`).toBe("Flat (Mid-Terrace)");
    });
});
