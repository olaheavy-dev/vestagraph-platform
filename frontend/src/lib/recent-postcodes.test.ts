import {
    addRecent,
    clearRecent,
    keptSince,
    localToday,
    MAX_RECENT,
    readRecent,
    RECENT_KEY,
    turnOff,
    turnOn,
    type StorageLike,
} from "./recent-postcodes";

// Expected values are worked by hand from the plan's constraints (storage key, version 1, five entries newest first, kept for 12
// calendar months with 29 Feb clamping to 28 Feb), not read from the code.
function fake(initial?: string): {
    storage: () => StorageLike;
    data: Map<string, string>;
    spies: StorageLike;
} {
    const data = new Map<string, string>();
    if (initial !== undefined) data.set(RECENT_KEY, initial);
    const spies = {
        getItem: vi.fn((key: string) => data.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => void data.set(key, value)),
        removeItem: vi.fn((key: string) => void data.delete(key)),
    };
    return { storage: () => spies, data, spies };
}
const TODAY = "2026-12-05";
const stored = (data: Map<string, string>) => JSON.parse(data.get(RECENT_KEY) ?? "null") as unknown;
const body = (entries: { postcode: string; addedOn: string }[]) =>
    JSON.stringify({ version: 1, entries });

describe("readRecent", () => {
    it("is off, and writes nothing, when the key is absent (RECENT-01)", () => {
        const { storage, spies } = fake();
        expect(readRecent(storage, TODAY)).toEqual({ kind: "off" });
        expect(spies.setItem).not.toHaveBeenCalled();
        expect(spies.removeItem).not.toHaveBeenCalled();
    });

    it("is unavailable when reaching storage throws", () => {
        const throwing = () => {
            throw new Error("blocked");
        };
        expect(readRecent(throwing, TODAY)).toEqual({ kind: "unavailable" });
    });

    it("is unavailable when getItem throws", () => {
        const storage = () => ({
            getItem: () => {
                throw new Error("blocked");
            },
            setItem: vi.fn(),
            removeItem: vi.fn(),
        });
        expect(readRecent(storage, TODAY)).toEqual({ kind: "unavailable" });
    });

    it.each([
        "not json",
        '{"version":2}',
        '{"version":1}',
        '{"version":1,"entries":[{"postcode":"x","addedOn":"2026-01-01"}]}',
        "null",
    ])("treats %s as off and leaves it alone", (value) => {
        const { storage, spies, data } = fake(value);
        expect(readRecent(storage, TODAY)).toEqual({ kind: "off" });
        expect(spies.setItem).not.toHaveBeenCalled();
        expect(data.get(RECENT_KEY)).toBe(value);
    });

    it("keeps one copy of a repeated postcode and at most five entries", () => {
        const six = ["NB1 4XY", "NB2 1AA", "NB3 1AA", "NB4 1AA", "NB5 1AA", "NB6 1AA"];
        const repeated = [
            { postcode: "NB1 4XY", addedOn: TODAY },
            ...six.map((postcode) => ({ postcode, addedOn: TODAY })),
        ];
        const state = readRecent(fake(body(repeated)).storage, TODAY);
        expect(state.kind === "on" && state.entries.map((e) => e.postcode)).toEqual(
            six.slice(0, 5),
        );
    });

    it("reads a list that is on", () => {
        const entries = [{ postcode: "NB7 1RR", addedOn: "2026-12-01" }];
        expect(readRecent(fake(body(entries)).storage, TODAY)).toEqual({ kind: "on", entries });
    });

    it("drops an entry older than 12 months and rewrites the value; keeps the same day a year back (RECENT-14)", () => {
        const { storage, data } = fake(
            body([
                { postcode: "NB1 4XY", addedOn: "2025-12-05" },
                { postcode: "NB7 1RR", addedOn: "2025-12-04" },
            ]),
        );
        expect(readRecent(storage, TODAY)).toEqual({
            kind: "on",
            entries: [{ postcode: "NB1 4XY", addedOn: "2025-12-05" }],
        });
        expect(stored(data)).toEqual({
            version: 1,
            entries: [{ postcode: "NB1 4XY", addedOn: "2025-12-05" }],
        });
    });
});

describe("keptSince", () => {
    it("is the same day 12 months before", () => {
        expect(keptSince("2026-12-05")).toBe("2025-12-05");
    });
    it("clamps 29 February to 28 February", () => {
        expect(keptSince("2028-02-29")).toBe("2027-02-28");
    });
});

describe("localToday", () => {
    it("uses the local calendar date", () => {
        expect(localToday(new Date(2026, 11, 5, 23, 30))).toBe("2026-12-05");
    });
});

describe("turnOn, turnOff, clearRecent", () => {
    it("turnOn writes an empty list and returns on with no entries (RECENT-03)", () => {
        const { storage, data } = fake();
        expect(turnOn(storage)).toEqual({ kind: "on", entries: [] });
        expect(stored(data)).toEqual({ version: 1, entries: [] });
    });

    it("turnOn is unavailable, and tries to remove the key, when setItem throws", () => {
        const removeItem = vi.fn();
        const storage = () => ({
            getItem: () => null,
            setItem: () => {
                throw new DOMException("full", "QuotaExceededError");
            },
            removeItem,
        });
        expect(turnOn(storage)).toEqual({ kind: "unavailable" });
        expect(removeItem).toHaveBeenCalled();
    });

    it("turnOn is unavailable when the read-back differs", () => {
        const removeItem = vi.fn();
        const storage = () => ({ getItem: () => null, setItem: vi.fn(), removeItem });
        expect(turnOn(storage)).toEqual({ kind: "unavailable" });
        expect(removeItem).toHaveBeenCalled();
    });

    it("clearRecent leaves the key with no entries (RECENT-08)", () => {
        const { storage, data } = fake(body([{ postcode: "NB1 4XY", addedOn: "2026-12-01" }]));
        expect(clearRecent(storage, TODAY)).toEqual({ kind: "on", entries: [] });
        expect(stored(data)).toEqual({ version: 1, entries: [] });
    });

    it("clearRecent in a stale tab does not bring the setting back after another tab turned it off (RECENT-09)", () => {
        const { storage, data, spies } = fake();
        expect(clearRecent(storage, TODAY)).toEqual({ kind: "off" });
        expect(data.has(RECENT_KEY)).toBe(false);
        expect(spies.setItem).not.toHaveBeenCalled();
    });

    it("clearRecent that cannot write removes the list and reads as off, as a reload would", () => {
        const removeItem = vi.fn();
        const storage = () => ({
            getItem: () => body([{ postcode: "NB1 4XY", addedOn: TODAY }]),
            setItem: () => {
                throw new DOMException("full", "QuotaExceededError");
            },
            removeItem,
        });
        expect(clearRecent(storage, TODAY)).toEqual({ kind: "off" });
        expect(removeItem).toHaveBeenCalledWith(RECENT_KEY);
    });

    it("turnOff removes the key (RECENT-09)", () => {
        const { storage, data } = fake(body([]));
        expect(turnOff(storage)).toEqual({ kind: "off" });
        expect(data.has(RECENT_KEY)).toBe(false);
    });

    it("turnOff is unavailable when storage throws", () => {
        expect(
            turnOff(() => {
                throw new Error("blocked");
            }),
        ).toEqual({ kind: "unavailable" });
    });
});

describe("addRecent", () => {
    it("writes nothing while off (RECENT-01)", () => {
        const { storage, spies } = fake();
        expect(addRecent(storage, "NB1 4XY", TODAY)).toEqual({ kind: "off" });
        expect(spies.setItem).not.toHaveBeenCalled();
    });

    it("moves a repeat to the top, listed once (RECENT-05)", () => {
        const { storage } = fake(body([]));
        addRecent(storage, "NB1 4XY", TODAY);
        addRecent(storage, "NB7 1RR", TODAY);
        const state = addRecent(storage, "NB1 4XY", TODAY);
        expect(state).toEqual({
            kind: "on",
            entries: [
                { postcode: "NB1 4XY", addedOn: TODAY },
                { postcode: "NB7 1RR", addedOn: TODAY },
            ],
        });
    });

    it("keeps the last five, newest first (RECENT-05)", () => {
        const { storage } = fake(body([]));
        const six = ["NB1 4XY", "NB2 1AA", "NB3 1AA", "NB4 1AA", "NB5 1AA", "NB6 1AA"];
        let state = readRecent(storage, TODAY);
        for (const postcode of six) state = addRecent(storage, postcode, TODAY);
        expect(MAX_RECENT).toBe(5);
        expect(state.kind === "on" && state.entries.map((e) => e.postcode)).toEqual([
            "NB6 1AA",
            "NB5 1AA",
            "NB4 1AA",
            "NB3 1AA",
            "NB2 1AA",
        ]);
    });

    it("does not write again for a postcode already at the top on the same day (RECENT-07)", () => {
        const { storage, spies } = fake(body([{ postcode: "NB1 4XY", addedOn: TODAY }]));
        const state = addRecent(storage, "NB1 4XY", TODAY);
        expect(state).toEqual({ kind: "on", entries: [{ postcode: "NB1 4XY", addedOn: TODAY }] });
        expect(spies.setItem).not.toHaveBeenCalled();
    });

    it("normalises the postcode before keeping it", () => {
        const { storage } = fake(body([]));
        const state = addRecent(storage, "nb1  4xy", TODAY);
        expect(state.kind === "on" && state.entries[0]?.postcode).toBe("NB1 4XY");
    });

    it("keeps the list and the setting when the write throws, and removes nothing (a full disk must not turn the setting off)", () => {
        const removeItem = vi.fn();
        const kept = [{ postcode: "NB7 1RR", addedOn: TODAY }];
        const storage = () => ({
            getItem: () => body(kept),
            setItem: () => {
                throw new DOMException("full", "QuotaExceededError");
            },
            removeItem,
        });
        expect(addRecent(storage, "NB1 4XY", TODAY)).toEqual({ kind: "on", entries: kept });
        expect(removeItem).not.toHaveBeenCalled();
    });
});
