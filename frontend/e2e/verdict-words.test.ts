import { describe, expect, it } from "vitest";
import { assertNoVerdictWords, verdictWordsIn } from "./support/verdict-words";

describe("verdictWordsIn", () => {
    it("verdictWordsIn_wholeWordsAnyCase_found", () => {
        expect(
            verdictWordsIn("A Safe home, verified and APPROVED. Score, rating, ranking."),
        ).toEqual(["Safe", "verified", "APPROVED", "Score", "rating", "ranking"]);
    });
    it("verdictWordsIn_partOfAnotherWord_notFound", () => {
        expect(verdictWordsIn("safeguard unverified operating scoreboard")).toEqual([]);
    });
    it("verdictWordsIn_pluralsAndOtherForms_found", () => {
        expect(
            verdictWordsIn("Scores, ratings, rankings, scored, rated, ranked, ranks, scoring"),
        ).toEqual([
            "Scores",
            "ratings",
            "rankings",
            "scored",
            "rated",
            "ranked",
            "ranks",
            "scoring",
        ]);
    });
});

describe("assertNoVerdictWords", () => {
    it("assertNoVerdictWords_blankText_throws", () => {
        // A blank page must not pass: nothing was read, so nothing was checked.
        expect(() => assertNoVerdictWords("")).toThrow(/empty/);
        expect(() => assertNoVerdictWords("  \n ")).toThrow(/empty/);
    });
    it("assertNoVerdictWords_verdictWord_throwsNamingIt", () => {
        expect(() => assertNoVerdictWords("A safe home")).toThrow(/safe/);
    });
    it("assertNoVerdictWords_plainText_passes", () => {
        expect(() => assertNoVerdictWords("Facts with their sources")).not.toThrow();
    });
});
