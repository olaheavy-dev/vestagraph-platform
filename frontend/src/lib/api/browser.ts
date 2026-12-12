import createClient from "openapi-fetch";

import type { paths } from "./schema";

/**
 * The typed API client for Client Components. The OpenAPI paths already start with `/api`, so the
 * base is empty: `api.POST("/api/area-check")` requests `/api/area-check` on the frontend's own
 * origin. In production Caddy sends `/api/*` on to the API; without Caddy (dev, e2e) the
 * same-origin proxy (src/app/api/[...path]/route.ts) forwards it. There is no sign-in in the pilot (decision 0063); if
 * there ever is, the proxy will add the credentials server-side so the browser never holds them:
 *
 *     const { data, error } = await api.POST("/api/area-check", { body });
 */
export const api = createClient<paths>({ baseUrl: "" });
