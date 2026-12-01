// The complete-postcode rule (register line FE-90): the pattern for "UKPostCodeType" ("UK Post-code, corresponding to
// BS7666") in GOV.UK's "Bulk data transfer for sponsors: XML schema" (page updated 3 July 2025,
// https://www.gov.uk/government/publications/bulk-data-transfer-for-sponsors-xml-schema), file
// XML_schema/BulkDataCommon-v2.1.xsd. The official pattern also lists lower-case letters; normalisePostcode upper-cases
// first, so only the upper-case form is kept. The second letter of an outward code may be A to H or J to Y (not I, not Z),
// and GIR 0AA is allowed on its own. It only decides where the landing box sends the text; Check an area does the real
// lookup. Worked cases: packages/fixtures/test-cases/postcode-format.json.
const COMPLETE =
    /^(GIR 0AA|([A-Z][0-9]{1,2}|[A-Z][A-HJ-Y][0-9]{1,2}|[A-Z][0-9][A-Z]|[A-Z][A-HJ-Y][0-9]?[A-Z]) [0-9][A-Z]{2})$/;

/** Upper-cases and removes all white space; when 5 to 7 characters remain, puts one space before the last three. */
export function normalisePostcode(text: string): string {
    const tidy = text.replace(/\s+/g, "").toUpperCase();
    if (tidy.length >= 5 && tidy.length <= 7) return `${tidy.slice(0, -3)} ${tidy.slice(-3)}`;
    return tidy;
}

export function isCompletePostcode(text: string): boolean {
    return COMPLETE.test(normalisePostcode(text));
}
