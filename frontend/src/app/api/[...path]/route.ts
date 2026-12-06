// The browser's way to the backend: GET /api/area-check here is GET {API_BASE_URL}/api/area-check there (the prefix stays, as it does with Caddy).
// Owned by house-template-nextjs; the work is in src/lib/api/proxy.ts.
import { forward } from "@/lib/api/proxy";

async function handle(request: Request, { params }: RouteContext<"/api/[...path]">) {
    const { path } = await params;
    return forward(request, path, {
        baseUrl: process.env.API_BASE_URL,
        credentials: {},
    });
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
