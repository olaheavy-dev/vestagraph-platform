import { describe, expect, it } from "vitest";
import { verdictWordsIn } from "./support/verdict-words";

describe("verdictWordsIn", () => {
    it("verdictWordsIn_wholeWordsAnyCase_found", () => {
        expect(
            verdictWordsIn("A Safe home, verified and APPROVED. Score, rating, ranking."),
        ).toEqual(["Safe", "verified", "APPROVED", "Score", "rating", "ranking"]);
    });
    it("verdictWordsIn_partOfAnotherWord_notFound", () => {
        expect(verdictWordsIn("safeguard unverified scores operating")).toEqual([]);
    });
});
