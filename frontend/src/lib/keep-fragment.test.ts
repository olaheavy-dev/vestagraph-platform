import { keepFragmentWhileHydrating } from "./keep-fragment";

// Next's router writes the page's own address with `history.replaceState` when it hydrates, and that address has no fragment. A link
// opened on a page that has loaded but not hydrated (goto("/area") then "/area#postcode=...") sets the fragment first, and the write
// would remove it, so the page would show an empty form. The first seconds of a page keep the fragment the address holds.
describe("keepFragmentWhileHydrating", () => {
    let stop: () => void;
    beforeEach(() => {
        window.history.replaceState(null, "", "/area#postcode=NB1%204XY");
    });
    afterEach(() => {
        stop?.();
        window.history.replaceState(null, "", "/");
    });

    it("keeps the fragment when the router writes the same address without it", () => {
        stop = keepFragmentWhileHydrating(window, 1000);
        window.history.replaceState({ tree: 1 }, "", "/area");
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
        expect(window.location.pathname).toBe("/area");
        expect(window.history.state).toEqual({ tree: 1 });
    });

    it("leaves an address that has its own fragment, another path, or a push alone", () => {
        stop = keepFragmentWhileHydrating(window, 1000);
        window.history.replaceState(null, "", "/area#sample");
        expect(window.location.hash).toBe("#sample");
        window.history.replaceState(null, "", "/how-it-works");
        expect(window.location.pathname + window.location.hash).toBe("/how-it-works");
        window.history.pushState(null, "", "/area");
        expect(window.location.hash).toBe("");
    });

    it("keeps the query string of the written address", () => {
        stop = keepFragmentWhileHydrating(window, 1000);
        window.history.replaceState(null, "", "/area?x=1");
        // A different query is a different address: the fragment is kept only for the same path and query.
        expect(window.location.href).toContain("/area?x=1");
        expect(window.location.hash).toBe("");
    });

    it("stops after its time and when stopped", () => {
        vi.useFakeTimers();
        stop = keepFragmentWhileHydrating(window, 1000);
        vi.advanceTimersByTime(1100);
        window.history.replaceState(null, "", "/area");
        expect(window.location.hash).toBe("");
        vi.useRealTimers();
        window.history.replaceState(null, "", "/area#sample");
        stop = keepFragmentWhileHydrating(window, 1000);
        stop();
        window.history.replaceState(null, "", "/area");
        expect(window.location.hash).toBe("");
    });
});
