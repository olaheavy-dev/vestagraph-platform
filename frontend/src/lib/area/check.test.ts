import { checkPostcode } from "./check";
import { sampleAnswer } from "./sample-answers";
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

const lookupUnavailable = {
    error: {
        type: "https://vestagraph.com/problems/postcode-lookup-unavailable",
        title: "Postcode lookup unavailable",
        status: 503,
    },
    response: { status: 503 },
};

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
        ["found", sampleAnswer("NB1 4XY")],
        ["notFound", { state: "notFound" }],
        ["notCovered", { state: "notCovered", nation: "wales" }],
        [
            "notCovered in a crown dependency",
            { state: "notCovered", nation: "crown-dependency", place: "isle-of-man" },
        ],
        ["retired", { state: "retired", retiredOn: "2024-03" }],
        ["noLocation", { state: "noLocation" }],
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

    describe("a found answer of the wrong shape (the contract's own arrays and strings are missing)", () => {
        const okFound = async () => {
            const { sampleAnswer } = await import("./sample-answers");
            return sampleAnswer("NB1 4XY") as AreaAnswer & { state: "found" };
        };
        const outcomeFor = async (data: unknown) =>
            checkPostcode("NB2 2AA", {
                samples,
                signal: signal(),
                client: client({ data: data as AreaAnswer, response: { status: 200 } }),
            });

        it("reads a well-formed found answer as an answer", async () => {
            expect((await outcomeFor(await okFound())).kind).toBe("answer");
        });

        it.each([
            ["no result", (a: Record<string, unknown>) => delete a.result],
            ["no records", (a: Record<string, unknown>) => delete a.records],
            ["records that are not a list", (a: Record<string, unknown>) => (a.records = "x")],
            ["an empty result", (a: Record<string, unknown>) => (a.result = {})],
            ["no postcode", (a: Record<string, unknown>) => delete a.postcode],
            [
                "no distances",
                (a: Record<string, unknown>) =>
                    delete (a.result as Record<string, unknown>).distances,
            ],
            [
                "no topics",
                (a: Record<string, unknown>) => delete (a.result as Record<string, unknown>).topics,
            ],
            [
                "no glance",
                (a: Record<string, unknown>) => delete (a.result as Record<string, unknown>).glance,
            ],
            [
                "a glance with no questions",
                (a: Record<string, unknown>) =>
                    delete (a.result as { glance: Record<string, unknown> }).glance.questions,
            ],
        ])("reads %s as could not load", async (_name, damage) => {
            const answer = structuredClone(await okFound()) as unknown as Record<string, unknown>;
            damage(answer);
            expect(await outcomeFor(answer)).toEqual({ kind: "couldNotLoad" });
        });
    });

    describe("the area figures the page draws (DA-48): places held, distance bars and the green-space bar", () => {
        type Result = Record<string, unknown> & {
            heldPlaces: { count: unknown; farthestMetres: unknown; bars: unknown[] };
            greenSpaceBar: unknown;
        };
        const withResult = async (change: (result: Result) => void) => {
            const { sampleAnswer } = await import("./sample-answers");
            const answer = structuredClone(sampleAnswer("NB1 4XY")) as unknown as {
                result: Result;
            };
            change(answer.result);
            return checkPostcode("NB2 2AA", {
                samples,
                signal: signal(),
                client: client({
                    data: answer as unknown as AreaAnswer,
                    response: { status: 200 },
                }),
            });
        };

        it.each([
            ["the figures as the sample holds them", () => {}],
            [
                "no places held (an older answer)",
                (r: Result) => delete (r as Partial<Result>).heldPlaces,
            ],
            [
                "no green-space bar (an older answer)",
                (r: Result) => delete (r as Partial<Result>).greenSpaceBar,
            ],
            ["a null green-space bar (no share held)", (r: Result) => (r.greenSpaceBar = null)],
            [
                "no held distance (farthest null, no bars)",
                (r: Result) => {
                    r.heldPlaces.farthestMetres = null;
                    r.heldPlaces.bars = [];
                },
            ],
            [
                "a real 0 places held",
                (r: Result) => {
                    r.heldPlaces = { count: 0, farthestMetres: null, bars: [] };
                },
            ],
            [
                "a bar of 0 and a bar of 100",
                (r: Result) => {
                    r.heldPlaces.bars = [
                        { recordId: "A", percent: 0 },
                        { recordId: "B", percent: 100 },
                    ];
                },
            ],
            [
                "a farthest distance as a decimal string",
                (r: Result) => (r.heldPlaces.farthestMetres = "1300.5"),
            ],
        ])("accepts %s", async (_name, change) => {
            expect((await withResult(change)).kind).toBe("answer");
        });

        it.each([
            ["places held that is not an object", (r: Result) => (r.heldPlaces = "14" as never)],
            ["a count that is not a whole number", (r: Result) => (r.heldPlaces.count = 1.5)],
            ["a negative count", (r: Result) => (r.heldPlaces.count = -1)],
            ["a count as text", (r: Result) => (r.heldPlaces.count = "14")],
            ["bars that are not a list", (r: Result) => (r.heldPlaces.bars = {} as never)],
            [
                "a farthest distance that is not a number or text",
                (r: Result) => (r.heldPlaces.farthestMetres = true),
            ],
            [
                "a bar over 100",
                (r: Result) => (r.heldPlaces.bars = [{ recordId: "A", percent: 101 }]),
            ],
            [
                "a bar under 0",
                (r: Result) => (r.heldPlaces.bars = [{ recordId: "A", percent: -1 }]),
            ],
            [
                "a bar that is not whole",
                (r: Result) => (r.heldPlaces.bars = [{ recordId: "A", percent: 9.5 }]),
            ],
            [
                "a bar as text",
                (r: Result) => (r.heldPlaces.bars = [{ recordId: "A", percent: "9" }]),
            ],
            ["a bar with no record id", (r: Result) => (r.heldPlaces.bars = [{ percent: 9 }])],
            [
                "a green-space bar over 100",
                (r: Result) => (r.greenSpaceBar = { recordId: "G", percent: 120 }),
            ],
            [
                "a green-space bar that is not whole",
                (r: Result) => (r.greenSpaceBar = { recordId: "G", percent: 94.5 }),
            ],
            [
                "a green-space bar with no record id",
                (r: Result) => (r.greenSpaceBar = { percent: 94 }),
            ],
            ["a green-space bar that is a number", (r: Result) => (r.greenSpaceBar = 94)],
        ])("reads %s as could not load", async (_name, change) => {
            expect(await withResult(change)).toEqual({ kind: "couldNotLoad" });
        });
    });

    describe("the answer states of the real-data lookup (AREA-54 to AREA-57, AREA-04, AREA-28, AREA-19)", () => {
        const check = (reply: Reply | Error) =>
            checkPostcode("NB2 2AA", { samples, signal: signal(), client: client(reply) });

        it("retired answer maps to retired card", async () => {
            const data = { state: "retired", retiredOn: "2024-03" } as AreaAnswer;
            expect(await check({ data, response: { status: 200 } })).toEqual({
                kind: "answer",
                answer: data,
                sample: false,
                placeName: null,
            });
        });

        it("reads a retired answer with no month as could not load, never as a month we made up", async () => {
            const data = { state: "retired" } as AreaAnswer;
            expect(await check({ data, response: { status: 200 } })).toEqual({
                kind: "couldNotLoad",
            });
        });

        it("noLocation answer maps to no-location card", async () => {
            const data = { state: "noLocation" } as AreaAnswer;
            expect(await check({ data, response: { status: 200 } })).toMatchObject({
                kind: "answer",
                answer: { state: "noLocation" },
            });
        });

        it("crown-dependency maps to not-yet-covered", async () => {
            const data = {
                state: "notCovered",
                nation: "crown-dependency",
                place: "channel-islands",
            } as AreaAnswer;
            expect(await check({ data, response: { status: 200 } })).toMatchObject({
                kind: "answer",
                answer: { state: "notCovered", nation: "crown-dependency" },
            });
        });

        it.each([undefined, "mars"])(
            "reads a Crown dependency answer with place %s as could not load (no guessed place)",
            async (place) => {
                const data = {
                    state: "notCovered",
                    nation: "crown-dependency",
                    place,
                } as unknown as AreaAnswer;
                expect(await check({ data, response: { status: 200 } })).toEqual({
                    kind: "couldNotLoad",
                });
            },
        );

        it("reads a notCovered answer for a nation we do not know as could not load", async () => {
            const data = { state: "notCovered", nation: "mars" } as unknown as AreaAnswer;
            expect(await check({ data, response: { status: 200 } })).toEqual({
                kind: "couldNotLoad",
            });
        });

        it("422 maps to the inline format message", async () => {
            expect(await check(problem(422, "Not valid"))).toEqual({ kind: "invalid" });
        });

        it("lookup-unavailable 503 maps to AREA-28", async () => {
            expect(await check(lookupUnavailable)).toEqual({ kind: "lookupUnavailable" });
        });

        it("other 503 maps to could not load", async () => {
            expect(await check(problem(503, "Service unavailable"))).toEqual({
                kind: "couldNotLoad",
            });
        });

        it("keeps the closed check apart from the lookup being unavailable", async () => {
            expect(await check(problem(503, "Not available yet"))).toEqual({ kind: "closed" });
        });

        it.each([
            ["no search distances", "searchDistances"],
            ["no council rent", "councilRent"],
            ["no border flag", "crossesBorder"],
        ])("reads a found answer with %s as could not load", async (_name, key) => {
            const answer = structuredClone(sampleAnswer("NB1 4XY")) as unknown as {
                result: Record<string, unknown>;
            };
            delete answer.result[key];
            expect(
                await check({ data: answer as unknown as AreaAnswer, response: { status: 200 } }),
            ).toEqual({ kind: "couldNotLoad" });
        });
    });
});
