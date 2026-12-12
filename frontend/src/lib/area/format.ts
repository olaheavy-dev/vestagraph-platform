// Formatting for the Check an area result. These functions select and word what the records hold; none calculates a figure that is
// shown (rule 2). Money is shown as published, never rounded; distances are the engine's own `display` strings and are not made here.

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

/** The text a missing value reads as (rule 7): never a zero, never blank. */
export const NOT_KNOWN = "Not known";

/** Digits with a comma every three places, from the right. Works on text, so a long amount is never turned into a float. */
export function groupDigits(digits: string): string {
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** A published amount in pounds as text ("1389.60"): pounds with a thousands comma, pence only when not ".00", never rounded. */
export function formatMoney(amount: string): string {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
    if (!match) return NOT_KNOWN;
    const pounds = groupDigits(match[1] ?? "0");
    const pence = (match[2] ?? "").padEnd(2, "0");
    return pence === "" || pence === "00" ? `£${pounds}` : `£${pounds}.${pence}`;
}

/** An amount in pence (a whole number) as pounds, with integer arithmetic only. */
export function formatPence(pence: number): string {
    if (!Number.isInteger(pence) || pence < 0) return NOT_KNOWN;
    const pounds = Math.trunc(pence / 100);
    const rest = pence % 100;
    return formatMoney(`${pounds}.${String(rest).padStart(2, "0")}`);
}

function decimalParts(value: number | string): { whole: bigint; fraction: string } {
    const [whole = "0", fraction = ""] = String(value).trim().split(".");
    return { whole: BigInt(whole === "" ? "0" : whole), fraction: fraction.replace(/0+$/, "") };
}

/** Compares two metre values exactly (a number or a decimal string): positive when `a` is longer, 0 when equal. Never compares text. */
export function compareMetres(a: number | string, b: number | string): number {
    const left = decimalParts(a);
    const right = decimalParts(b);
    if (left.whole !== right.whole) return left.whole > right.whole ? 1 : -1;
    const width = Math.max(left.fraction.length, right.fraction.length);
    const [x, y] = [left.fraction.padEnd(width, "0"), right.fraction.padEnd(width, "0")];
    return x === y ? 0 : x > y ? 1 : -1;
}

/** "2026-07" as "July 2026"; text that is not a month is returned as written. */
export function monthYear(yyyyMm: string): string {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(yyyyMm);
    if (!match) return yyyyMm;
    return `${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/** The month's name alone ("July"), or the text as written. */
export function monthName(yyyyMm: string): string {
    const match = /^\d{4}-(0[1-9]|1[0-2])$/.exec(yyyyMm);
    return match ? (MONTHS[Number(match[1]) - 1] ?? yyyyMm) : yyyyMm;
}

/** A recorded text without the sample data's " (synthetic)" tag, which the "Sample data" label already says. */
export function plain(value: string): string {
    return value.replace(/\s*\(synthetic\)/g, "").trim();
}

/**
 * A recorded text without the sample data's own tags: "(synthetic)", "(synthetic example)" and "(to confirm from the download)". The
 * "Sample data" label already says the figures are made up; a real answer carries none of these tags. Any other text is kept as written.
 */
export function tidy(value: string): string {
    return value
        .replace(/\s*\((synthetic|synthetic example|to confirm from the download)\)/g, "")
        .trim();
}

/** A recorded area name without the sample data's " (synthetic)" tag, which the "Sample data" label already says. */
export function plainName(name: string): string {
    return name.replace(/ \(synthetic\)$/, "");
}

export type LevelInput = {
    kind: string;
    areaName?: string;
    radiusMetres?: number;
    sideMetres?: number;
};

const ONE_MILE_METRES = 1609.344;

/**
 * The words for the area a fact covers (DA-14), or null when we have none (the row then says nothing rather than guess). `noun`
 * names what a radius holds: "Applications" gives "Applications within 500 m of the postcode centre".
 */
export function levelLine(level: LevelInput, noun?: string): string | null {
    switch (level.kind) {
        case "from-postcode-centre":
            return "From the postcode centre";
        case "postcode":
            return "This postcode";
        case "neighbourhood":
            return level.areaName ? `Neighbourhood: ${plainName(level.areaName)}` : null;
        case "local-authority":
            return level.areaName ? `Council area: ${plainName(level.areaName)}` : null;
        case "grid-square":
            return level.sideMetres === 1000 ? "The 1 km square around this postcode" : null;
        case "radius": {
            const metres = level.radiusMetres;
            if (metres === undefined) return null;
            const lead = noun ? `${noun} within` : "Within";
            if (metres === ONE_MILE_METRES) return `${lead} 1 mile`;
            if (Number.isInteger(metres) && metres % 10 === 0 && metres < 1609) {
                return `${lead} ${groupDigits(String(metres))} m of the postcode centre`;
            }
            return null;
        }
        default:
            return null;
    }
}
