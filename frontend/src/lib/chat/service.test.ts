import { handOverArea, takeHandover } from "./handover";
import { makeReceipt, unconnectedChatService } from "./service";
import type { ResultView } from "@/lib/area/view";

describe("the consent receipt", () => {
    it("test_makeReceipt_holdsTheTimeAndStatementVersion1", () => {
        expect(makeReceipt(new Date("2026-12-13T10:00:00Z"))).toEqual({
            agreedAt: "2026-12-13T10:00:00.000Z",
            statementVersion: 1,
        });
    });
});

describe("unconnectedChatService (the chat's server is not built)", () => {
    it("test_connected_isFalse", () => {
        expect(unconnectedChatService.connected).toBe(false);
    });

    it("test_arrival_reportsUnavailable_soNoCardOrCheckIsShown (WCHAT-123)", async () => {
        await expect(unconnectedChatService.arrival()).resolves.toEqual(["unavailable"]);
    });

    it("test_check_failsClosedAsUnavailable", async () => {
        await expect(unconnectedChatService.check()).resolves.toEqual({
            ok: false,
            cause: "unavailable",
        });
    });

    it("test_check_withoutWebCrypto_saysTheBrowserCantRunIt", async () => {
        vi.stubGlobal("crypto", undefined);
        try {
            await expect(unconnectedChatService.check()).resolves.toEqual({
                ok: false,
                cause: "no-crypto",
            });
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("test_send_isRefusedAsUnavailable", async () => {
        const events = [];
        for await (const event of unconnectedChatService.send(
            { text: "hi", receipt: makeReceipt(new Date()), postcode: null },
            new AbortController().signal,
        )) {
            events.push(event);
        }
        expect(events).toEqual([{ type: "paused", kinds: ["unavailable"] }]);
    });
});

describe("the hand-over", () => {
    it("test_takeHandover_readsOnceThenNothing", () => {
        const view = { postcode: "NB1 4XY" } as ResultView;
        handOverArea({ view, from: "area" });
        expect(takeHandover()?.view.postcode).toBe("NB1 4XY");
        expect(takeHandover()).toBeNull();
    });
});
