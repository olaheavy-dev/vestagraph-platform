// Runs before every page request: sets the Content Security Policy (src/lib/csp.ts). The other
// security headers are static and come from next.config.ts.
import { NextResponse, type NextRequest } from "next/server";

import { connectOrigins, contentSecurityPolicy, usesNonce } from "@/lib/csp";

const CSP = "content-security-policy";

// The energy certificate page (ENERGY-39 to ENERGY-41, ENERGY-55, ENERGY-58): its lookup answers are never cached, and a certificate
// number (20 digits once spaces and dashes are taken out) is never accepted in a query string. The refusal says nothing about the number.
const ENERGY_PAGE = "/energy-certificate";

function carriesCertificateNumber(search: string): boolean {
    let text: string;
    try {
        text = decodeURIComponent(search.replace(/\+/g, " "));
    } catch {
        text = search;
    }
    return /\d{20}/.test(text.replace(/[\s-]/g, ""));
}

export function proxy(request: NextRequest) {
    const response = pageResponse(request);
    if (request.nextUrl.pathname === ENERGY_PAGE) response.headers.set("cache-control", "no-store");
    return response;
}

function pageResponse(request: NextRequest) {
    if (
        request.nextUrl.pathname === ENERGY_PAGE &&
        carriesCertificateNumber(request.nextUrl.search)
    ) {
        return new NextResponse("Bad request", {
            status: 400,
            headers: { "content-type": "text/plain; charset=utf-8" },
        });
    }
    const options = {
        dev: process.env.NODE_ENV === "development",
        // Read per request, like API_BASE_URL, so one build serves every environment.
        connectSrc: connectOrigins(process.env.CSP_CONNECT_SRC),
    };
    if (!usesNonce(request.nextUrl.pathname)) {
        const response = NextResponse.next();
        response.headers.set(CSP, contentSecurityPolicy(options));
        return response;
    }
    const nonce = btoa(crypto.randomUUID());
    const policy = contentSecurityPolicy({ ...options, nonce });
    // Next.js reads the nonce from the request's policy and puts it on every script it renders.
    const headers = new Headers(request.headers);
    headers.set(CSP, policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set(CSP, policy);
    return response;
}

export const config = {
    matcher: [
        {
            // Pages only: not the API proxy, build assets or prefetches (which aren't documents).
            source: "/((?!api(?:/|$)|_next/static|_next/image|favicon.ico).*)",
            missing: [
                { type: "header", key: "next-router-prefetch" },
                { type: "header", key: "purpose", value: "prefetch" },
            ],
        },
    ],
};
