import { VestagraphLoader } from "@/components/VestagraphLoader";

// The route loading state (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3). Next.js shows it inside the shared shell
// while a page of the (site) group is still being prepared on the server, and swaps the page in when it is ready. It copies the shape the
// batch 4 pages share (a Forest Atlas header, then cards on Warm Paper), so the page lands with little movement. One polite status says
// what is happening ("Loading the page…": true on every route, founder, 14 Dec 2026; new wording for the copy review); the skeleton bars
// are decoration (aria-hidden) and carry no heading, so the arriving page keeps its one h1.
//
// Cache Components (`cacheComponents: true` in next.config.ts): without a Suspense boundary, a page that reads uncached data fails
// `next build`. This file is that boundary for every (site) page, so such a page would build anyway and stream behind this loader
// instead of failing. Every (site) page is static today; a page meant to stay static should keep `pages.spec.ts` and its own checks.
export default function Loading() {
    return (
        <div className="vg-loading">
            <div className="vg-loading-head" data-loading-head="">
                <div className="vg-wrap vg-loading-head-inner">
                    <VestagraphLoader size="route" label="Loading the page…" />
                    <div className="flex w-full flex-col gap-3" aria-hidden="true">
                        <span className="vg-skeleton-on-forest h-10 w-[22.5rem]" />
                        <span className="vg-skeleton-on-forest h-3.5 w-[30rem]" />
                    </div>
                </div>
                <div className="vg-loader-progress" aria-hidden="true" />
            </div>
            <div className="vg-wrap vg-loading-body" data-loading-skeletons="" aria-hidden="true">
                <div className="vg-loading-metrics">
                    {[0, 1, 2].map((key) => (
                        <div key={key} className="vg-skeleton-card">
                            <span className="vg-skeleton w-1/2" />
                            <span className="vg-skeleton w-3/4" data-shape="title" />
                            <span className="vg-skeleton w-11/12" />
                        </div>
                    ))}
                </div>
                <div className="vg-loading-dossier">
                    <div className="vg-skeleton-card">
                        <span className="vg-skeleton w-2/5" data-shape="title" />
                        <span className="vg-skeleton w-11/12" />
                        <span className="vg-skeleton w-5/6" />
                        <span className="vg-skeleton w-2/3" />
                    </div>
                    <div className="vg-skeleton-card">
                        <span className="vg-skeleton w-1/2" data-shape="title" />
                        <span className="vg-skeleton w-full" data-shape="block" />
                        <span className="vg-skeleton w-2/3" />
                    </div>
                </div>
            </div>
        </div>
    );
}
