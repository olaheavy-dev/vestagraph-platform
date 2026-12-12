import { StateNotice } from "./StateNotice";

/**
 * A search that reaches into another nation (AREA-32, B9; AreaStatesPilot, "Search crossing the border"). It is drawn on a found result
 * when the answer's `crossesBorder` is true, and nothing else changes: the places found in England stay, and a topic with nothing found
 * still says "no record in this source", never that none exist (AREA-35); its gap line in the list and the topic sheet carries the
 * search distance (TOPIC-09). The board's "What England-only
 * means" link has no target yet (parked, the design's copy-review list), and the header already offers "Check another postcode".
 * The result's own heading keeps focus on arrival, so this one does not take it.
 */
export function BorderNotice() {
    return (
        <StateNotice
            title="Some places may be missing"
            cause="The search around this postcode reaches into another nation, which we don't cover yet."
            reassurance="Everything shown is in England; places across the border may be missing from the lists and the map."
            focusTarget={false}
        />
    );
}
