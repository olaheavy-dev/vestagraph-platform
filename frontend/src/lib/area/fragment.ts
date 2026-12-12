// The Check an area address fragment (design, agent's call 4): `#sample` or `#postcode=<encoded postcode>`, optionally followed by
// `&topic=<topic key>`. The fragment is never sent to a server (decisions 0014 and 0046).

export type Fragment =
    | { kind: "none" }
    | { kind: "sample"; topic: string | null }
    | { kind: "postcode"; value: string; topic: string | null };

function decode(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value; // a malformed % sequence: keep the text as typed
    }
}

function split(text: string): { head: string; topic: string | null } {
    const at = text.indexOf("&topic=");
    if (at === -1) return { head: text, topic: null };
    return { head: text.slice(0, at), topic: decode(text.slice(at + "&topic=".length)) };
}

export function readFragment(hash: string): Fragment {
    const text = hash.startsWith("#") ? hash.slice(1) : hash;
    const { head, topic } = split(text);
    if (head === "sample") return { kind: "sample", topic };
    if (head.startsWith("postcode="))
        return { kind: "postcode", value: decode(head.slice("postcode=".length)), topic };
    return { kind: "none" };
}

/** The fragment (with its `#`) that opens a sample or a postcode, and optionally a topic. */
export function fragmentFor(
    target: "sample" | { postcode: string },
    topic: string | null = null,
): string {
    const head =
        target === "sample" ? "#sample" : `#postcode=${encodeURIComponent(target.postcode)}`;
    return topic === null ? head : `${head}&topic=${encodeURIComponent(topic)}`;
}

/** The link Share gives away: the postcode in the fragment, never a topic (SHARE-04) and never a query string (SHARE-05). */
export function shareUrl(origin: string, postcode: string): string {
    return `${origin}/area${fragmentFor({ postcode })}`;
}
