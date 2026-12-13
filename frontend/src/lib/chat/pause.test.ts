import { firstPause, PAUSE_ORDER } from "./pause";
import type { PauseKind } from "./copy";

// Design section 3 and chat.feature's header: "When several apply, the line shown is the first of: unavailable, the monthly cap,
// the daily cap, the visitor's own 15, the rate limit, the turn limit." Worked by hand from that sentence: for every pair, the one
// earlier in that list wins (WCHAT-128 to WCHAT-142).
const ORDER_FROM_THE_SPEC: PauseKind[] = ["unavailable", "monthly", "daily", "own", "rate", "turn"];

describe("firstPause", () => {
    it("test_order_isTheSpecifiedOrder", () => {
        expect(PAUSE_ORDER).toEqual(ORDER_FROM_THE_SPEC);
    });

    it("test_none_returnsNull", () => {
        expect(firstPause([])).toBeNull();
    });

    const pairs = ORDER_FROM_THE_SPEC.flatMap((earlier, i) =>
        ORDER_FROM_THE_SPEC.slice(i + 1).map((later) => [earlier, later] as const),
    );

    it("test_pairs_coverAllFifteenScenarios", () => {
        expect(pairs).toHaveLength(15);
    });

    it.each(pairs)("test_pair_%s_and_%s_showsOnlyTheFirst", (earlier, later) => {
        expect(firstPause([later, earlier])).toBe(earlier);
        expect(firstPause([earlier, later])).toBe(earlier);
    });
});
