// The web app's liveness check, used by the web image's health check (deploy/compose.yml) and the
// web release (images-web.yml): answers while the server runs, without calling the backend, and
// names the commit the build was made from. next.config.ts sends it with Cache-Control: no-store. The backend's own checks are at /api/health/*. The
// response is prerendered, so GIT_COMMIT is read by `next build`, not by the running server.
export function GET() {
    return Response.json({ status: "ok", commit: process.env.GIT_COMMIT || null });
}
