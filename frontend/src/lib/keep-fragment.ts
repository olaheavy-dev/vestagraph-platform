/**
 * Keeps the address's fragment while the page hydrates. Next's router writes the page's own address with `history.replaceState` when it
 * hydrates, and that address has no fragment: a link opened on a page that has loaded but not hydrated (it sets "#postcode=..." in
 * between) would lose it, and Check an area would show an empty form. For `forMs` after the page's scripts first run, a `replaceState`
 * for the same path and query that carries no fragment keeps the one the address holds. `pushState` and any other address are untouched.
 * Returns a function that puts the original back.
 */
export function keepFragmentWhileHydrating(target: Window, forMs: number): () => void {
    const history = target.history;
    const original = history.replaceState;
    history.replaceState = function (data: unknown, unused: string, url?: string | URL | null) {
        if (url !== undefined && url !== null) {
            const next = new URL(String(url), target.location.href);
            const here = target.location;
            if (
                next.hash === "" &&
                here.hash !== "" &&
                next.pathname === here.pathname &&
                next.search === here.search
            ) {
                next.hash = here.hash;
                return original.call(this, data, unused, next.pathname + next.search + next.hash);
            }
        }
        return original.call(this, data, unused, url);
    };
    const restore = () => {
        if (history.replaceState !== original) history.replaceState = original;
    };
    const timer = setTimeout(restore, forMs);
    return () => {
        clearTimeout(timer);
        restore();
    };
}
