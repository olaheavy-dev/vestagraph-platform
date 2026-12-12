import { act, renderHook, waitFor } from "@testing-library/react";
import type { Fragment } from "@/lib/area/fragment";
import type { CheckOutcome } from "@/lib/area/check";
import type { SampleSet } from "@/lib/area/types";
import { useAreaCheck } from "./useAreaCheck";

const checkPostcode = vi.fn();
vi.mock("@/lib/area/check", () => ({
    checkPostcode: (...args: unknown[]) => checkPostcode(...args) as unknown,
}));

const samples: SampleSet = { postcodes: ["NB1 4XY", "NB7 1RR", "NB9 9ZZ"], default: "NB1 4XY" };
const found = (postcode: string): CheckOutcome => ({
    kind: "answer",
    answer: { state: "found", postcode } as never,
    sample: false,
    placeName: null,
});

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => (resolve = done));
    return { promise, resolve };
}

const at = (value: string, topic: string | null = null): Fragment => ({
    kind: "postcode",
    value,
    topic,
});

describe("useAreaCheck", () => {
    beforeEach(() => checkPostcode.mockReset());

    it("is idle without a fragment and invalid for an incomplete postcode, with no check", () => {
        const idle = renderHook(() => useAreaCheck({ kind: "none" }, samples));
        expect(idle.result.current.state).toEqual({ kind: "idle" });
        const invalid = renderHook(() => useAreaCheck(at("NB1 4X"), samples));
        expect(invalid.result.current.state).toMatchObject({ kind: "invalid" });
        expect(checkPostcode).not.toHaveBeenCalled();
    });

    it("checks the tidy postcode and shows loading, then the answer", async () => {
        const first = deferred<CheckOutcome>();
        checkPostcode.mockReturnValueOnce(first.promise);
        const { result } = renderHook(() => useAreaCheck(at(" nb2  2aa "), samples));
        expect(result.current.state).toEqual({ kind: "loading", postcode: "NB2 2AA" });
        expect(checkPostcode.mock.calls[0]?.[0]).toBe("NB2 2AA");
        await act(async () => first.resolve(found("NB2 2AA")));
        expect(result.current.state).toMatchObject({ kind: "found", postcode: "NB2 2AA" });
    });

    it("aborts the previous request for a new postcode and ignores its late answer", async () => {
        const first = deferred<CheckOutcome>();
        const second = deferred<CheckOutcome>();
        checkPostcode.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
        const { result, rerender } = renderHook(
            ({ fragment }: { fragment: Fragment }) => useAreaCheck(fragment, samples),
            { initialProps: { fragment: at("NB2 2AA") } },
        );
        rerender({ fragment: at("NB3 3AA") });
        const firstSignal = (checkPostcode.mock.calls[0]?.[1] as { signal: AbortSignal }).signal;
        expect(firstSignal.aborted).toBe(true);
        await act(async () => second.resolve(found("NB3 3AA")));
        await act(async () => first.resolve(found("NB2 2AA")));
        expect(result.current.state).toMatchObject({ kind: "found", postcode: "NB3 3AA" });
    });

    it("does not check again when only the topic changes", async () => {
        checkPostcode.mockResolvedValue(found("NB2 2AA"));
        const { result, rerender } = renderHook(
            ({ fragment }: { fragment: Fragment }) => useAreaCheck(fragment, samples),
            { initialProps: { fragment: at("NB2 2AA") } },
        );
        await waitFor(() => expect(result.current.state.kind).toBe("found"));
        rerender({ fragment: at("NB2 2AA", "flood") });
        rerender({ fragment: at("NB2 2AA", null) });
        expect(checkPostcode).toHaveBeenCalledTimes(1);
        expect(result.current.state.kind).toBe("found");
    });

    it("uses the default sample postcode for #sample", async () => {
        checkPostcode.mockResolvedValue(found("NB1 4XY"));
        renderHook(() => useAreaCheck({ kind: "sample", topic: null }, samples));
        await waitFor(() => expect(checkPostcode).toHaveBeenCalled());
        expect(checkPostcode.mock.calls[0]?.[0]).toBe("NB1 4XY");
    });

    it("calls onFound once with the postcode for a found answer", async () => {
        checkPostcode.mockResolvedValue(found("NB1 4XY"));
        const onFound = vi.fn();
        const { result } = renderHook(() => useAreaCheck(at("NB1 4XY"), samples, onFound));
        await waitFor(() => expect(result.current.state.kind).toBe("found"));
        expect(onFound).toHaveBeenCalledExactlyOnceWith("NB1 4XY");
    });

    it.each<[string, CheckOutcome, string]>([
        [
            "not found",
            { kind: "answer", answer: { state: "notFound" }, sample: false, placeName: null },
            "notFound",
        ],
        [
            "not covered",
            {
                kind: "answer",
                answer: { state: "notCovered", nation: "wales" },
                sample: false,
                placeName: null,
            },
            "notCovered",
        ],
        ["closed", { kind: "closed" }, "closed"],
        ["could not load", { kind: "couldNotLoad" }, "couldNotLoad"],
    ])("never calls onFound for %s", async (_name, outcome, kind) => {
        checkPostcode.mockResolvedValue(outcome);
        const onFound = vi.fn();
        const { result } = renderHook(() => useAreaCheck(at("NB2 2AA"), samples, onFound));
        await waitFor(() => expect(result.current.state.kind).toBe(kind));
        expect(onFound).not.toHaveBeenCalled();
    });

    it("checks again on retry", async () => {
        checkPostcode
            .mockResolvedValueOnce({ kind: "couldNotLoad" })
            .mockResolvedValueOnce(found("NB2 2AA"));
        const { result } = renderHook(() => useAreaCheck(at("NB2 2AA"), samples));
        await waitFor(() => expect(result.current.state.kind).toBe("couldNotLoad"));
        act(() => result.current.retry());
        await waitFor(() => expect(result.current.state.kind).toBe("found"));
        expect(checkPostcode).toHaveBeenCalledTimes(2);
    });

    it("keeps a found result when a retry finds the postcode lookup down (AREA-30)", async () => {
        checkPostcode
            .mockResolvedValueOnce(found("NB2 2AA"))
            .mockResolvedValueOnce({ kind: "lookupUnavailable" });
        const { result } = renderHook(() => useAreaCheck(at("NB2 2AA"), samples));
        await waitFor(() => expect(result.current.state.kind).toBe("found"));
        act(() => result.current.retry());
        await waitFor(() => expect(checkPostcode).toHaveBeenCalledTimes(2));
        await act(async () => {});
        expect(result.current.state).toMatchObject({ kind: "found", postcode: "NB2 2AA" });
    });

    it("keeps a found result when a retry cannot load (AREA-30)", async () => {
        checkPostcode
            .mockResolvedValueOnce(found("NB2 2AA"))
            .mockResolvedValueOnce({ kind: "couldNotLoad" });
        const { result } = renderHook(() => useAreaCheck(at("NB2 2AA"), samples));
        await waitFor(() => expect(result.current.state.kind).toBe("found"));
        act(() => result.current.retry());
        await waitFor(() => expect(checkPostcode).toHaveBeenCalledTimes(2));
        await act(async () => {});
        expect(result.current.state.kind).toBe("found");
    });

    it.each([
        [
            "a retired answer",
            {
                kind: "answer",
                answer: { state: "retired", retiredOn: "2024-03" },
                sample: false,
                placeName: null,
            },
            { kind: "retired", postcode: "NB2 2AA", retiredOn: "2024-03" },
        ],
        [
            "a no-location answer",
            { kind: "answer", answer: { state: "noLocation" }, sample: false, placeName: null },
            { kind: "noLocation", postcode: "NB2 2AA" },
        ],
        [
            "a crown dependency",
            {
                kind: "answer",
                answer: { state: "notCovered", nation: "crown-dependency", place: "isle-of-man" },
                sample: false,
                placeName: null,
            },
            {
                kind: "notCovered",
                postcode: "NB2 2AA",
                nation: "crown-dependency",
                place: "isle-of-man",
            },
        ],
        [
            "the lookup being unavailable",
            { kind: "lookupUnavailable" },
            { kind: "lookupUnavailable", postcode: "NB2 2AA" },
        ],
        ["a 422", { kind: "invalid" }, { kind: "invalid", text: "NB2 2AA", refused: true }],
    ] as [string, CheckOutcome, unknown][])(
        "settles %s into its own state",
        async (_name, outcome, state) => {
            checkPostcode.mockResolvedValue(outcome);
            const { result } = renderHook(() => useAreaCheck(at("NB2 2AA"), samples));
            await waitFor(() => expect(result.current.state).toEqual(state));
        },
    );
});
