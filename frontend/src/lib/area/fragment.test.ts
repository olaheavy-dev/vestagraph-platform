import { fragmentFor, readFragment, shareUrl } from "./fragment";

describe("readFragment", () => {
    it("reads a postcode value and keeps a topic", () => {
        expect(readFragment("#postcode=nb1%204xy&topic=flood")).toEqual({
            kind: "postcode",
            value: "nb1 4xy",
            topic: "flood",
        });
    });
    it("reads a postcode value without a topic", () => {
        expect(readFragment("#postcode=SW1A%201AA")).toEqual({
            kind: "postcode",
            value: "SW1A 1AA",
            topic: null,
        });
    });
    it("reads the sample fragment and keeps its topic", () => {
        expect(readFragment("#sample")).toEqual({ kind: "sample", topic: null });
        expect(readFragment("#sample&topic=radon")).toEqual({ kind: "sample", topic: "radon" });
    });
    it("returns none for an empty or unknown fragment", () => {
        expect(readFragment("")).toEqual({ kind: "none" });
        expect(readFragment("#other=1")).toEqual({ kind: "none" });
    });
    it("does not throw on a malformed % sequence and keeps the raw text", () => {
        expect(readFragment("#postcode=%E0%A4%A")).toEqual({
            kind: "postcode",
            value: "%E0%A4%A",
            topic: null,
        });
    });
});

describe("fragmentFor", () => {
    it("writes the postcode encoded, with an optional topic", () => {
        expect(fragmentFor({ postcode: "NB1 4XY" })).toBe("#postcode=NB1%204XY");
        expect(fragmentFor({ postcode: "NB1 4XY" }, "flood")).toBe(
            "#postcode=NB1%204XY&topic=flood",
        );
        expect(fragmentFor("sample")).toBe("#sample");
        expect(fragmentFor("sample", "radon")).toBe("#sample&topic=radon");
    });
});

describe("shareUrl", () => {
    it("is the address with the postcode in the fragment and never a topic (SHARE-04)", () => {
        expect(shareUrl("https://x", "NB1 4XY")).toBe("https://x/area#postcode=NB1%204XY");
    });
});
