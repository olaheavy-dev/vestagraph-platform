import { expect, type Page, type Request } from "@playwright/test";
import vector from "../../src/lib/report/altcha-vector.test-data.json";

// A mock of the two Report a problem calls for the end-to-end tests: there is no API in the e2e run. The challenge is the shared
// vector (cost 10, so solving takes milliseconds); the report is answered as a step says. A report no step set up fails the test, and
// every call is recorded (method, URL, headers, body) for the "never the postcode" checks (REPORT-20).

export type ReportCall = {
    method: string;
    url: string;
    headers: { [name: string]: string };
    body: unknown;
};

export type ReportApi = {
    /**
     * Answer every report with this status. 204 has no body; any other status gets `body` (a problem document as JSON, or any text with
     * `contentType`, as Cloudflare's HTML 429 page).
     */
    answer(status: number, body?: unknown, options?: { contentType?: string }): void;
    /** Every call the page made, in order (challenge requests and reports). */
    readonly calls: readonly ReportCall[];
    /** The reports only. */
    readonly reports: readonly ReportCall[];
};

type Plan = { status: number; body: unknown; contentType: string } | null;

export function installReportApi(page: Page): { api: ReportApi; finish(): void } {
    const calls: ReportCall[] = [];
    const unexpected: string[] = [];
    let plan: Plan = null;

    const record = (request: Request) => {
        let body: unknown = null;
        try {
            body = request.postDataJSON();
        } catch {
            body = request.postData();
        }
        calls.push({
            method: request.method(),
            url: request.url(),
            headers: request.headers(),
            body,
        });
    };

    void page.route("**/api/report-problem/challenge", async (route) => {
        record(route.request());
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(vector.challenge),
        });
    });
    void page.route("**/api/report-problem", async (route) => {
        const request = route.request();
        record(request);
        const current = plan;
        if (current === null) {
            unexpected.push(`${request.method()} ${request.url()}`);
            await route.fulfill({ status: 500, body: "unexpected" });
            return;
        }
        if (current.status === 204) {
            await route.fulfill({ status: 204 });
            return;
        }
        await route.fulfill({
            status: current.status,
            contentType: current.contentType,
            body:
                typeof current.body === "string"
                    ? current.body
                    : JSON.stringify(current.body ?? {}),
        });
    });

    const api: ReportApi = {
        answer(status, body, options) {
            plan = {
                status,
                body,
                contentType: options?.contentType ?? "application/problem+json",
            };
        },
        calls,
        get reports() {
            return calls.filter((call) => call.method === "POST");
        },
    };
    return {
        api,
        finish() {
            expect(unexpected, "a report no step had set up").toEqual([]);
        },
    };
}
