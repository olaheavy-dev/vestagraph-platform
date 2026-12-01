import { metadata } from "./layout";

// next/font/local only works inside Next.js's build, so the test stands in for the font objects.
vi.mock("@/fonts/fonts", () => ({
    bricolage: { variable: "b" },
    geist: { variable: "g" },
    geistMono: { variable: "m" },
}));

describe("root layout metadata", () => {
    it("is titled Vestagraph, with no template placeholder text", () => {
        expect(metadata.title).toBe("Vestagraph");
        expect(metadata.description).toBeUndefined();
    });
});
