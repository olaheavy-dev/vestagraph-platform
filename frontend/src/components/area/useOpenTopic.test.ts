import { act, renderHook } from "@testing-library/react";
import { readFragment } from "@/lib/area/fragment";
import { useOpenTopic } from "./useOpenTopic";

const KEYS = ["flood", "schools", "crime"];
const hook = (hash: string) => {
    window.location.hash = hash;
    return renderHook(({ hash: current }) => useOpenTopic(readFragment(current), KEYS), {
        initialProps: { hash },
    });
};

describe("useOpenTopic", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        window.location.hash = "";
        document.body.innerHTML = "";
    });

    it("reports the topic the fragment names, and none for a fragment without one", () => {
        expect(hook("#postcode=NB1%204XY&topic=flood").result.current.openTopic).toBe("flood");
        expect(hook("#postcode=NB1%204XY").result.current.openTopic).toBeNull();
        expect(hook("#sample&topic=schools").result.current.openTopic).toBe("schools");
        expect(hook("").result.current.openTopic).toBeNull();
    });

    it("opens nothing for a key that is not a shown topic (TOPIC-16)", () => {
        expect(hook("#postcode=NB1%204XY&topic=not-a-topic").result.current.openTopic).toBeNull();
        // A topic we only link to has no sheet either.
        expect(hook("#postcode=NB1%204XY&topic=noise").result.current.openTopic).toBeNull();
    });

    it("opening a topic adds &topic= to the address and keeps the postcode part exactly as it was (TOPIC-16)", () => {
        // The postcode part is whatever the visitor typed; it is never rewritten.
        const { result } = hook("#postcode=nb14xy");
        act(() => result.current.open("flood"));
        expect(window.location.hash).toBe("#postcode=nb14xy&topic=flood");
        const sample = hook("#sample");
        act(() => sample.result.current.open("crime"));
        expect(window.location.hash).toBe("#sample&topic=crime");
    });

    it("opening a second topic replaces the first in the history, so one Back closes the sheet", () => {
        const { result, rerender } = hook("#postcode=NB1%204XY");
        const before = window.history.length;
        act(() => result.current.open("flood"));
        expect(window.history.length).toBe(before + 1);
        rerender({ hash: window.location.hash });
        act(() => result.current.open("schools"));
        expect(window.location.hash).toBe("#postcode=NB1%204XY&topic=schools");
        expect(window.history.length).toBe(before + 1);
    });

    it("ignores a key that is not a shown topic", () => {
        const { result } = hook("#postcode=NB1%204XY");
        act(() => result.current.open("noise"));
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
    });

    it("closing goes back when this page pushed the topic", () => {
        const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        const { result, rerender } = hook("#postcode=NB1%204XY");
        act(() => result.current.open("flood"));
        rerender({ hash: window.location.hash });
        act(() => result.current.close());
        expect(back).toHaveBeenCalledTimes(1);
        // A second press while Back is still on its way does nothing more.
        act(() => result.current.close());
        expect(back).toHaveBeenCalledTimes(1);
    });

    it("closing replaces the address when the visitor arrived on a link that names the topic", () => {
        const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        const before = window.history.length;
        const { result } = hook("#postcode=NB1%204XY&topic=flood");
        act(() => result.current.close());
        expect(back).not.toHaveBeenCalled();
        expect(window.location.hash).toBe("#postcode=NB1%204XY");
        expect(window.history.length).toBeLessThanOrEqual(before + 1);
    });

    it("moves focus back to the control that opened the topic once it closes, or to the row's button", () => {
        const opener = document.createElement("button");
        const row = document.createElement("li");
        row.id = "topic-flood";
        const rowButton = document.createElement("button");
        rowButton.setAttribute("data-topic-open", "");
        row.append(rowButton);
        document.body.append(opener, row);

        const { result, rerender } = hook("#postcode=NB1%204XY");
        act(() => result.current.open("flood", opener));
        rerender({ hash: "#postcode=NB1%204XY&topic=flood" });
        rerender({ hash: "#postcode=NB1%204XY" });
        expect(document.activeElement).toBe(opener);

        // A topic opened from a link in the address has no opener: focus goes to the topic's row.
        const linked = hook("#postcode=NB1%204XY&topic=flood");
        linked.rerender({ hash: "#postcode=NB1%204XY" });
        expect(document.activeElement).toBe(rowButton);
    });
});
