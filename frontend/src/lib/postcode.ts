// The complete-postcode rule (register line FE-90): the shape already in the fixtures schema
// (packages/fixtures/schema/postcode-area.schema.json, $defs.postcode.pattern). It only decides where the landing
// box sends the text; Check an area does the real lookup. Worked cases: packages/fixtures/test-cases/postcode-format.json.
const COMPLETE = /^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$/;

/** Upper-cases and removes all white space; when 5 to 7 characters remain, puts one space before the last three. */
export function normalisePostcode(text: string): string {
    const tidy = text.replace(/\s+/g, "").toUpperCase();
    if (tidy.length >= 5 && tidy.length <= 7) return `${tidy.slice(0, -3)} ${tidy.slice(-3)}`;
    return tidy;
}

export function isCompletePostcode(text: string): boolean {
    return COMPLETE.test(normalisePostcode(text));
}
