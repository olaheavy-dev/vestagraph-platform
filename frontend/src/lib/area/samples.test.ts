import { sampleSet } from "./samples";
import { sampleAnswer, samplePlaceName } from "./sample-answers";
import areaResult from "@/lib/generated/area-result.json";

describe("sampleSet", () => {
    it("lists the England postcodes and the unknown one, the sample role first (agent's call 2)", () => {
        // Written from packages/fixtures/data/postcode-area.json: NB1 4XY (role sample), NB7 1RR (test), unknown NB9 9ZZ.
        expect(sampleSet()).toEqual({
            postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"],
            default: "NB1 4XY",
        });
    });
});

describe("sampleAnswer", () => {
    it("answers NB1 4XY as found, with its result and every one of its records", async () => {
        const answer = sampleAnswer("NB1 4XY");
        expect(answer?.state).toBe("found");
        if (answer?.state !== "found") throw new Error("not found");
        expect(answer.nation).toBe("england");
        expect(answer.result).toEqual(
            areaResult.postcodes.find((entry) => entry.postcode === "NB1 4XY"),
        );
        expect(answer.records.length).toBeGreaterThan(0);
        expect(answer.records.every((record) => record.postcode === "NB1 4XY")).toBe(true);
        expect(answer.records.map((record) => record.id)).toContain("NB1-4XY-AREA-SCHOOL-1");
    });
    it("answers NB7 1RR as found", () => {
        expect(sampleAnswer("NB7 1RR")?.state).toBe("found");
    });
    it("answers the unknown sample postcode as not found", () => {
        expect(sampleAnswer("NB9 9ZZ")).toEqual({ state: "notFound" });
    });
    it("gives nothing for a postcode that is not a sample", () => {
        expect(sampleAnswer("NB2 2AA")).toBeUndefined();
    });
    it("names the place of a sample postcode, or null", () => {
        expect(samplePlaceName("NB1 4XY")).toBe("Northbridge (synthetic)");
        expect(samplePlaceName("NB9 9ZZ")).toBeNull();
    });
});
