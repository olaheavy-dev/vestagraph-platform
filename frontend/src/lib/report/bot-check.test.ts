import vector from "./altcha-vector.test-data.json";
import { encodePayload, solveBotCheck } from "./bot-check";

describe("solveBotCheck", () => {
    it("solves the shared vector to the same counter and key as the server's library", async () => {
        const proof = await solveBotCheck(
            new AbortController().signal,
            async () => vector.challenge,
        );
        const decoded = JSON.parse(atob(proof)) as {
            challenge: unknown;
            solution: unknown;
        };
        expect(decoded.solution).toEqual(vector.solution);
        expect(decoded.challenge).toEqual(vector.challenge);
    });

    it("encodes the same object as the server's own payload", () => {
        const expected: unknown = JSON.parse(atob(vector.payload));
        const proof = encodePayload(vector.challenge, vector.solution);
        expect(JSON.parse(atob(proof))).toEqual(expected);
    });

    it("stops when the signal is aborted", async () => {
        const controller = new AbortController();
        controller.abort();
        await expect(
            solveBotCheck(controller.signal, async () => vector.challenge),
        ).rejects.toThrow();
    });
});
