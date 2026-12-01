// OpenTelemetry for the server (https://nextjs.org/docs/app/guides/open-telemetry), set up through
// @vercel/otel: Next.js's own spans for every request, and a span for each fetch.
// Exporting is always off, whatever the environment says, as in the API (decision 0014: nothing
// is kept about anonymous visitors, and a trace of every request is something we would have to
// explain in the privacy notice). src/lib/telemetry.ts passes no span processors, so no exporter
// is created even when OTEL_EXPORTER_OTLP_ENDPOINT is set. Turning it on is a new decision.

export async function register() {
    if (process.env.NEXT_RUNTIME !== "nodejs") return;
    const [{ registerOTel }, { telemetryConfig }] = await Promise.all([
        import("@vercel/otel"),
        import("@/lib/telemetry"),
    ]);
    registerOTel(telemetryConfig(process.env));
}
