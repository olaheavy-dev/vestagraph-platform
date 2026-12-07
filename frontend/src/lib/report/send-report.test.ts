import createClient from "openapi-fetch";

import type { FactContext } from "@/lib/area/topic-detail";

import type { paths } from "@/lib/api/schema";

import { sendReport } from "./send-report";

const fact: FactContext = {
    recordId: "NB1-4XY-AREA-STOP-1",
    topicKey: "getting-around",
    recordTopic: "transport-stop",
    status: "recorded",
    source: { name: "NaPTAN", icon: "source-stop" },
    council: { name: "Northbridge Council", code: "E06999001" },
    shown: [],
};

function setup(answer: () => Response | Promise<Response>) {
    const requests: Request[] = [];
    const client = createClient<paths>({
        baseUrl: "http://frontend.test",
        fetch: async (request) => {
            requests.push(request);
            return answer();
        },
    });
    const solve = vi.fn(async () => "PROOF");
    const run = (online = true) =>
        sendReport(fact, "out-of-date", {
            signal: new AbortController().signal,
            online: () => online,
            client,
            solve,
        });
    return { requests, run, solve };
}

describe("sendReport", () => {
    it("is sent on 204, to /api/report-problem with no query string", async () => {
        const { requests, run } = setup(() => new Response(null, { status: 204 }));
        expect(await run()).toBe("sent");
        expect(requests).toHaveLength(1);
        const url = new URL(requests[0]!.url);
        expect(url.pathname).toBe("/api/report-problem");
        expect(url.search).toBe("");
        expect(await requests[0]!.json()).toEqual({
            source: "naptan",
            topic: "getting-around",
            recordId: null,
            council: "E06999001",
            reason: "out-of-date",
            altcha: "PROOF",
        });
    });

    it.each([400, 422, 500, 503])("fails on %i", async (status) => {
        const { run } = setup(
            () =>
                new Response(JSON.stringify({ title: "x" }), {
                    status,
                    headers: { "content-type": "application/problem+json" },
                }),
        );
        expect(await run()).toBe("failed");
    });

    it("fails on Cloudflare's 429 page, which is HTML and not JSON (REPORT-19)", async () => {
        const { run } = setup(
            () =>
                new Response("<html><body>Too many requests</body></html>", {
                    status: 429,
                    headers: { "content-type": "text/html" },
                }),
        );
        expect(await run()).toBe("failed");
    });

    it("fails when the request throws while online", async () => {
        const { run } = setup(() => {
            throw new TypeError("Failed to fetch");
        });
        expect(await run()).toBe("failed");
    });

    it("is offline when the request throws because the device went offline during the send (REPORT-18)", async () => {
        let online = true;
        const client = createClient<paths>({
            baseUrl: "http://frontend.test",
            fetch: async () => {
                online = false;
                throw new TypeError("Failed to fetch");
            },
        });
        const result = await sendReport(fact, "out-of-date", {
            signal: new AbortController().signal,
            online: () => online,
            client,
            solve: async () => "PROOF",
        });
        expect(result).toBe("offline");
    });

    it("fails when the bot check cannot be solved", async () => {
        const { run, solve } = setup(() => new Response(null, { status: 204 }));
        solve.mockRejectedValueOnce(new Error("no"));
        expect(await run()).toBe("failed");
    });

    it("is offline, with no request, when the browser says so (REPORT-18)", async () => {
        const { requests, run, solve } = setup(() => new Response(null, { status: 204 }));
        expect(await run(false)).toBe("offline");
        expect(requests).toHaveLength(0);
        expect(solve).not.toHaveBeenCalled();
    });
});
