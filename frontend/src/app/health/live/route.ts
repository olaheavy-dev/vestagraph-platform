// The web app's liveness check, for whatever runs it (no web image exists yet, so no compose
// file or Dockerfile uses it): answers while the server runs, without calling the backend, and
// names the commit the build was made from. The backend's own checks are at /api/health/*. The
// response is prerendered, so GIT_COMMIT is read by `next build`, not by the running server.
export function GET() {
    return Response.json({ status: "ok", commit: process.env.GIT_COMMIT || null });
}
