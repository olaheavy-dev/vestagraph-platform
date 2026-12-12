import { expect, type Page } from "@playwright/test";
import type { components } from "../../src/lib/api/schema";

// A mock of POST /api/area-check for the end-to-end tests: there is no API in the e2e run (design, "Constraints"). Bodies are typed from the
// generated contract (src/lib/api/schema.d.ts), so `tsc` checks every answer a step makes against it. By default a call the
// scenario did not set up fails the test, and every call is recorded (method, URL, body) for the "no request carries the
// postcode" checks (AREA-15).

type Schemas = components["schemas"];
export type FoundAnswer = Schemas["Found"];
export type NotFoundAnswer = Schemas["NotFound"];
export type NotCoveredAnswer = Schemas["NotCovered"];
export type RetiredAnswer = Schemas["Retired"];
export type NoLocationAnswer = Schemas["NoLocation"];
export type ProblemBody = { type: string; title: string; status: number; detail?: string | null };

export type AreaApiCall = { method: string; url: string; body: unknown };

export type AreaApi = {
    /** Answer every check with a contract-typed body (200) or the API's problem shape (503: the closed check). */
    answer(
        status: 200,
        body: FoundAnswer | NotFoundAnswer | NotCoveredAnswer | RetiredAnswer | NoLocationAnswer,
        options?: { delayMs?: number },
    ): void;
    answer(status: 503, body: ProblemBody, options?: { delayMs?: number }): void;
    /** Make every check fail as a network error. */
    abort(): void;
    /** Every call the page made, in order. */
    readonly calls: readonly AreaApiCall[];
};

type Plan =
    { kind: "answer"; status: number; body: unknown; delayMs: number } | { kind: "abort" } | null;

/** Installs the route on `page`; `finish()` fails the test if a check arrived that no step had set up. */
export function installAreaApi(page: Page): { api: AreaApi; finish(): void } {
    const calls: AreaApiCall[] = [];
    const unexpected: string[] = [];
    let plan: Plan = null;

    void page.route("**/api/area-check", async (route) => {
        const request = route.request();
        let body: unknown = null;
        try {
            body = request.postDataJSON();
        } catch {
            body = request.postData();
        }
        calls.push({ method: request.method(), url: request.url(), body });
        const current = plan;
        if (current === null) {
            unexpected.push(`${request.method()} ${request.url()}`);
            await route.fulfill({ status: 500, body: "unexpected" });
            return;
        }
        try {
            if (current.kind === "abort") {
                await route.abort("failed");
                return;
            }
            if (current.delayMs > 0) await new Promise((done) => setTimeout(done, current.delayMs));
            await route.fulfill({
                status: current.status,
                contentType:
                    current.status === 200 ? "application/json" : "application/problem+json",
                body: JSON.stringify(current.body),
            });
        } catch {
            // The test ended (the page closed) while a delayed answer was waiting: nothing is left to answer.
        }
    });

    const api: AreaApi = {
        answer(status: number, body: unknown, options?: { delayMs?: number }) {
            plan = { kind: "answer", status, body, delayMs: options?.delayMs ?? 0 };
        },
        abort() {
            plan = { kind: "abort" };
        },
        calls,
    } as AreaApi;

    return {
        api,
        finish() {
            expect(unexpected, "a call to /api/area-check no step had set up").toEqual([]);
        },
    };
}
