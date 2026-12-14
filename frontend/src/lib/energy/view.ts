// Wording for the energy certificate page. These helpers select and word what `energy-certificate-result.json` holds; none calculates a
// figure (rule 2). Money is the certificate's whole pence written in pounds (never rounded), dates are the file's own dates, and a fact the
// certificate lacks reads "Not on this certificate", never blank, zero or a raw code (rule 7, ENERGY-36).
import type {
    Certificate,
    Missing,
} from "@/lib/fixtures/types/generated-energy-certificate-result";
import { formatPence, monthName } from "@/lib/area/format";

export const NOT_ON_CERTIFICATE = "Not on this certificate";

export type ShownCertificate = Extract<Certificate, { outcome: "shown" }>;

export function isMissing(value: unknown): value is Missing {
    return (
        typeof value === "object" &&
        value !== null &&
        (value as { status?: unknown }).status === "missing"
    );
}

/** A fact as words, or "Not on this certificate". */
export function words(value: string | Missing): string {
    return isMissing(value) ? NOT_ON_CERTIFICATE : value;
}

/** A labelled fact for a pill: "Property type: Not on this certificate". The space is part of the text, never left to the layout. */
export function labelled(label: string, text: string): string {
    return `${label}: ${text}`;
}

/** The built form after the property type, in brackets with its leading space: " (Mid-Terrace)", quoted unchanged. */
export function bracketed(words: string): string {
    return ` (${words})`;
}

/** "2025-04-04" as "4 April 2025". */
export function longDate(iso: string): string {
    const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(iso);
    if (!match) return NOT_ON_CERTIFICATE;
    return `${Number(match[3])} ${monthName(`${match[1]}-${match[2]}`)} ${match[1]}`;
}

/** Whole pence in pounds ("£365.98"; "£139" when there are no pence), with integer arithmetic only. */
export function pounds(pence: number): string {
    return formatPence(pence);
}

/** The register's indicative cost ("£220 - £250") with the en dash the approved boards draw (design spec, display rule). */
export function costRange(text: string): string {
    return text.replace(/\s-\s/g, " – ");
}

// The certificate's parts, in the words the approved design uses. A code with no entry reads "Not on this certificate" (ENERGY-36).
const PART_NAMES: Record<string, string> = {
    walls: "Walls",
    roof: "Roof",
    floor: "Floor",
    windows: "Windows",
    "main-heating": "Main heating",
    "heating-controls": "Heating controls",
    "secondary-heating": "Secondary heating",
    "hot-water": "Hot water",
    lighting: "Lighting",
};

export function partName(code: string): string {
    return PART_NAMES[code] ?? NOT_ON_CERTIFICATE;
}

/** The register's link: its search page, which carries no certificate number (ENERGY-11, ENERGY-39). */
export const GOV_UK_SEARCH = "https://www.gov.uk/find-energy-certificate";
