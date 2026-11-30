// @vitest-environment node
import { registerOTel } from "@vercel/otel";
import { register } from "./instrumentation";

vi.mock("@vercel/otel", () => ({ registerOTel: vi.fn() }));

describe("instrumentation", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.mocked(registerOTel).mockClear();
    });

    it("registers no exporter even when an OTLP endpoint is configured", async () => {
        vi.stubEnv("NEXT_RUNTIME", "nodejs");
        vi.stubEnv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://collector:4318");
        await register();
        expect(registerOTel).toHaveBeenCalledOnce();
        const config = vi.mocked(registerOTel).mock.calls[0]?.[0];
        expect(typeof config).toBe("object");
        expect(config).toMatchObject({ spanProcessors: [] });
        expect(config).not.toHaveProperty("traceExporter");
    });

    it("does nothing outside the Node.js runtime", async () => {
        vi.stubEnv("NEXT_RUNTIME", "edge");
        await register();
        expect(registerOTel).not.toHaveBeenCalled();
    });
});
