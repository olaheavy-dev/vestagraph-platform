// The complete-postcode rule (register line FE-90): the shape already in the fixtures schema
// (packages/fixtures/schema/postcode-area.schema.json, $defs.postcode.pattern). It only decides where the landing
// box sends the text; Check an area does the real lookup. Worked cases: packages/fixtures/test-cases/postcode-format.json.
const COMPLETE = /^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$/;

/** Trims, upper-cases and collapses white space to single spaces; text typed with no space gets one before its last three characters. */
export function normalisePostcode(text: string): string {
    const tidy = text.trim().replace(/\s+/g, " ").toUpperCase();
    if (/^[A-Z0-9]{5,7}$/.test(tidy)) return `${tidy.slice(0, -3)} ${tidy.slice(-3)}`;
    return tidy;
}

export function isCompletePostcode(text: string): boolean {
    return COMPLETE.test(normalisePostcode(text));
}
