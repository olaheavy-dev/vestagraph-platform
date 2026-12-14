import "@/styles/loader.css";

/**
 * Vestagraph's one loading signal (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3): a small terraced roofline that
 * a line traces over and over, with one warm window, and a short sentence beside it. The drawing is decoration (aria-hidden); the
 * sentence is the status, read out politely. Under reduced motion the line stops, fully drawn, so it reads as a calm static emblem.
 * No JavaScript and no state: it works in a Server Component, a Client Component and a `loading.tsx`. The words are always the caller's,
 * so they say what is really happening: "Loading the page…" for a route (founder, 14 Dec 2026, prompt window), and "Checking official
 * records…" only for a real lookup, once one is wired.
 *
 * Sizes: `route` sits on the forest header of `(site)/loading.tsx`; `sm` is for an inline lookup (Check an area, the energy
 * certificate); `xs` is for the chat's thinking line. The lookup and chat uses are a follow-up (#608 PR body), not wired here.
 */
export type LoaderSize = "route" | "sm" | "xs";

export function VestagraphLoader({ size = "route", label }: { size?: LoaderSize; label: string }) {
    return (
        <div role="status" aria-live="polite" className="vg-loader" data-size={size}>
            <svg
                aria-hidden="true"
                focusable="false"
                className="vg-loader-art"
                viewBox="0 0 48 24"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {/* Three terraced houses: the faint roofline, then the line that traces it. */}
                <path className="vg-loader-base" d={ROOFLINE} pathLength={100} />
                <path className="vg-loader-trace" d={ROOFLINE} pathLength={100} />
                <rect
                    className="vg-loader-window"
                    x="22.25"
                    y="14"
                    width="4.5"
                    height="4.5"
                    rx="0.75"
                />
            </svg>
            <span className="vg-loader-label">
                {size === "route" ? <span className="vg-loader-dot" aria-hidden="true" /> : null}
                {label}
            </span>
        </div>
    );
}

const ROOFLINE = "M2 22V12l7.5-7 7.5 7v10M17 12l7.5-7 7.5 7v10M32 12l7.5-7 7.5 7v10M2 22h44";
