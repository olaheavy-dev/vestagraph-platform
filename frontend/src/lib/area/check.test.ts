import { checkPostcode } from "./check";
import type { AreaAnswer, SampleSet } from "./types";

const samples: SampleSet = { postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" };

type Reply = { data?: AreaAnswer; error?: unknown; response: { status: number } };

function client(reply: Reply | Error) {
    const calls: { path: string; body: unknown; signal: AbortSignal | undefined }[] = [];
    return {
        calls,
        POST: (async (path: string, init: { body: unknown; signal?: AbortSignal }) => {
            calls.push({ path, body: init.body, signal: init.signal });
            if (reply instanceof Error) throw reply;
            return reply;
        }) as never,
    };
}

const signal = () => new AbortController().signal;
const problem = (status: number, title: string) => ({
    error: { type: "about:blank", title, status },
    response: { status },
});

describe("checkPostcode", () => {
    it("answers a sample postcode from the bundled copies and never calls the client", async () => {
        const fake = client(new Error("must not be called"));
        const outcome = await checkPostcode("NB1 4XY", { samples, signal: signal(), client: fake });
        expect(fake.calls).toEqual([]);
        expect(outcome).toMatchObject({ kind: "answer", sample: true });
        if (outcome.kind !== "answer") throw new Error("no answer");
        expect(outcome.answer.state).toBe("found");
        expect(outcome.placeName).toBe("Northbridge (synthetic)");
    });

    it("answers the unknown sample postcode as not found, still a sample", async () => {
        const outcome = await checkPostcode("NB9 9ZZ", {
            samples,
            signal: signal(),
            client: client(new Error("no")),
        });
        expect(outcome).toEqual({
            kind: "answer",
            answer: { state: "notFound" },
            sample: true,
            placeName: null,
        });
    });

    it.each([
        ["found", { state: "found" }],
        ["notFound", { state: "notFound" }],
        ["notCovered", { state: "notCovered", nation: "wales" }],
    ])("gives a %s answer from the API with sample false", async (_name, data) => {
        const fake = client({ data: data as AreaAnswer, response: { status: 200 } });
        const outcome = await checkPostcode("NB2 2AA", { samples, signal: signal(), client: fake });
        expect(outcome).toEqual({ kind: "answer", answer: data, sample: false, placeName: null });
    });

    it("sends exactly the postcode in the body to /api/area-check, with the signal", async () => {
        const fake = client({ data: { state: "notFound" }, response: { status: 200 } });
        const controller = new AbortController();
        await checkPostcode("NB2 2AA", { samples, signal: controller.signal, client: fake });
        expect(fake.calls).toEqual([
            { path: "/api/area-check", body: { postcode: "NB2 2AA" }, signal: controller.signal },
        ]);
    });

    it("reads a 503 titled Not available yet as the closed check", async () => {
        const fake = client(problem(503, "Not available yet"));
        expect(await checkPostcode("NB2 2AA", { samples, signal: signal(), client: fake })).toEqual(
            { kind: "closed" },
        );
    });

    it.each([
        ["a 503 with another title", problem(503, "Service unavailable")],
        ["a 429", problem(429, "Too many requests")],
        ["a 500", problem(500, "Internal error")],
        ["a 422", problem(422, "Not valid")],
        ["a 200 with an unknown state", { data: { state: "other" }, response: { status: 200 } }],
        ["a network error", new TypeError("Failed to fetch")],
    ])("reads %s as could not load, never as closed or not found", async (_name, reply) => {
        const fake = client(reply as Reply | Error);
        expect(await checkPostcode("NB2 2AA", { samples, signal: signal(), client: fake })).toEqual(
            { kind: "couldNotLoad" },
        );
    });

    it("rejects with the AbortError when the signal is aborted", async () => {
        const controller = new AbortController();
        controller.abort();
        const abort = new DOMException("aborted", "AbortError");
        await expect(
            checkPostcode("NB2 2AA", {
                samples,
                signal: controller.signal,
                client: client(abort),
            }),
        ).rejects.toMatchObject({ name: "AbortError" });
    });
});
