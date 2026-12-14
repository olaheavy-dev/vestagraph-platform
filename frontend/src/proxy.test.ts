// @vitest-environment node
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";

import * as csp from "@/lib/csp";

import { config, proxy } from "./proxy";

vi.mock("@/lib/csp", async (original) => {
    const actual = await original<typeof csp>();
    return {
        ...actual,
        usesNonce: (pathname: string) => actual.usesNonce(pathname, ["/account"]),
    };
});

function policyOf(response: Response) {
    return response.headers.get("content-security-policy") ?? "";
}

describe("the proxy", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("sets the static policy on an ordinary page", () => {
        const response = proxy(new NextRequest("http://app.test/"));
        expect(policyOf(response)).toContain("script-src 'self' 'unsafe-inline'");
        expect(policyOf(response)).not.toContain("nonce-");
    });

    it("gives a nonce page a fresh nonce, in the response and in the request Next.js renders", () => {
        const first = proxy(new NextRequest("http://app.test/account/billing"));
        const second = proxy(new NextRequest("http://app.test/account"));
        const nonce = policyOf(first).match(/'nonce-([^']+)'/)?.[1];
        expect(nonce).toBeTruthy();
        expect(policyOf(second)).not.toContain(nonce);
        // NextResponse.next({ request }) passes overridden request headers on this way.
        expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(
            policyOf(first),
        );
    });

    it("adds CSP_CONNECT_SRC's origins, read per request", () => {
        vi.stubEnv("CSP_CONNECT_SRC", "https://files.example.com");
        expect(policyOf(proxy(new NextRequest("http://app.test/")))).toContain(
            "connect-src 'self' https://files.example.com",
        );
    });

    it.each(["/", "/homes/42", "/apiary", "/account"])("runs for the page %s", (url) => {
        expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    });

    it.each(["/api", "/api/v1/me", "/_next/static/chunks/a.js", "/_next/image", "/favicon.ico"])(
        "skips %s, which isn't a page",
        (url) => {
            expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
        },
    );

    it("skips prefetches", () => {
        const headers = { "next-router-prefetch": "1" };
        expect(unstable_doesMiddlewareMatch({ config, url: "/", headers })).toBe(false);
    });

    // The energy certificate page (ENERGY-41, ENERGY-55, ENERGY-58): never cached, and a number in the query string is refused.
    it("marks the energy certificate page and its lookup Cache-Control: no-store", () => {
        const page = proxy(new NextRequest("http://app.test/energy-certificate"));
        expect(page.headers.get("cache-control")).toBe("no-store");
        const lookup = proxy(
            new NextRequest("http://app.test/energy-certificate", { method: "POST" }),
        );
        expect(lookup.headers.get("cache-control")).toBe("no-store");
        expect(proxy(new NextRequest("http://app.test/")).headers.get("cache-control")).toBeNull();
    });

    it.each([
        "?certificate_number=0000-0000-0000-0000-0001",
        "?number=0000%200000%200000%200000%200001",
        "?n=00000000000000000001",
        "?00000000000000000001",
    ])(
        "refuses /energy-certificate%s with a 400 that says nothing about the number",
        async (query) => {
            const response = proxy(new NextRequest(`http://app.test/energy-certificate${query}`));
            expect(response.status).toBe(400);
            const body = await response.text();
            expect(body).not.toMatch(/\d{4}/);
            expect(response.headers.get("cache-control")).toBe("no-store");
        },
    );

    it("lets a query string with no certificate number through", () => {
        expect(proxy(new NextRequest("http://app.test/energy-certificate?_rsc=1x2y")).status).toBe(
            200,
        );
    });
});
