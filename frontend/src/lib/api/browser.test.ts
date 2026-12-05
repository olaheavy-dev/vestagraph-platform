// The OpenAPI paths already start with /api, so the browser client adds no prefix of its own
// (vestagraph-platform#439): Caddy, or the same-origin proxy, answers /api/* as it stands.
describe("the browser API client", () => {
    it("requests an OpenAPI path as it is, with no second /api in front", async () => {
        // A browser resolves a relative URL against the page; Node's Request needs that done for it.
        const NativeRequest = globalThis.Request;
        class PageRequest extends NativeRequest {
            constructor(input: RequestInfo | URL, init?: RequestInit) {
                super(
                    typeof input === "string" ? new URL(input, "http://frontend.test") : input,
                    init,
                );
            }
        }
        vi.stubGlobal("Request", PageRequest);
        try {
            vi.resetModules();
            const { api } = await import("./browser");
            const urls: string[] = [];
            const fetch = async (request: Request) => {
                urls.push(new URL(request.url).pathname);
                return Response.json({});
            };
            await api.POST("/api/area-check", { body: {} as never, fetch });
            expect(urls).toEqual(["/api/area-check"]);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
