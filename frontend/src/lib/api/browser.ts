import createClient from "openapi-fetch";

import type { paths } from "./schema";

/**
 * The typed API client for Client Components. It calls the frontend's own `/api` proxy, which
 * forwards to the backend on the server. There is no sign-in in the pilot (decision 0063); if
 * there ever is, the proxy will add the credentials server-side so the browser never holds them:
 *
 *     const { data, error } = await api.GET("/healthz");
 */
export const api = createClient<paths>({ baseUrl: "/api" });
