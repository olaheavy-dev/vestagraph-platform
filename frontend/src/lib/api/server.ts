import "server-only";

import createClient from "openapi-fetch";

import type { paths } from "./schema";

/**
 * The typed API client for Server Components, Server Actions and Route Handlers. It calls
 * `API_BASE_URL` directly, with no sign-in (the pilot has none, decision 0063):
 *
 *     const api = serverApi();
 *     const { data, error } = await api.GET("/healthz");
 *
 */
export function serverApi() {
    const baseUrl = process.env.API_BASE_URL;
    if (!baseUrl) throw new Error("API_BASE_URL is not set: see frontend/.env.example.");
    return createClient<paths>({ baseUrl });
}
