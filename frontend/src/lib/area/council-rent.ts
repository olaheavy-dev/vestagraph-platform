import { formatMoney, monthYear, NOT_KNOWN } from "./format";
import type { Found } from "./types";

export type CouncilRentAnswer = Found["result"]["councilRent"];

export const RENT_LABEL = "Council-wide average private rent";

const text = (value: unknown): string | null =>
    typeof value === "string" && value.trim() !== "" ? value.trim() : null;

/**
 * The council-wide rent line of Housing affordability (TOPIC-33, TOPIC-34), quoted from the answer's rent caption (the same caption
 * `council-result.json` holds): "Council-wide average private rent: £1,387 a month (October 2026, provisional)". Nothing is worked out
 * here (rule 2): the amount, the month and the count of provisional points are the caption's own words, only joined.
 *
 * - A trend caption holds the latest figure as `toValue` and `toPeriod`; its `provisionalPoints` counts the latest months that are
 *   provisional, so the latest figure is provisional when that count is not "0".
 * - A caption that is `missing` but still holds its latest point (`value`, `period`, `pointStatus`) shows that point.
 * - Any other caption (no council, a gap, not comparable, a figure that is missing) reads "Not known", never a figure and never zero
 *   (TOPIC-34, rule 7), when the council-rent record is recorded (`recorded`). When the record is itself a gap there is no line: the
 *   gap's own words ("No average private rent for this area in this source") are drawn as a gap row.
 */
export function councilRentLine(rent: CouncilRentAnswer, recorded: boolean): string | null {
    // A gap record draws its own gap row ("No average private rent for this area in this source"), never a line here.
    if (!recorded) return null;
    const values = rent.values;
    const amount = text(values.toValue) ?? text(values.value);
    const period = text(values.toPeriod) ?? text(values.period);
    if (rent.councilCode === null || amount === null || period === null) {
        // A recorded council-rent record whose caption holds no figure (no council code, a gap or a missing point) reads "Not known"
        // (TOPIC-34, rule 7), never nothing and never a figure.
        return `${RENT_LABEL}: ${NOT_KNOWN}`;
    }
    const money = formatMoney(amount);
    if (money === NOT_KNOWN) return `${RENT_LABEL}: ${NOT_KNOWN}`;
    const provisional =
        text(values.pointStatus) === "provisional" ||
        (text(values.toPeriod) !== null &&
            text(values.provisionalPoints) !== null &&
            text(values.provisionalPoints) !== "0");
    return `${RENT_LABEL}: ${money} a month (${monthYear(period)}${provisional ? ", provisional" : ""})`;
}
