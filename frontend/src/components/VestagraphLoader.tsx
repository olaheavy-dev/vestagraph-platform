import "@/styles/loader.css";

/**
 * Vestagraph's one loading signal (#608; docs/reviews/2026-12-13-recovery-screens-review.md, Screen 3): a small terraced roofline that
 * a line traces over and over, with one warm window, and a short sentence beside it. The drawing is decoration (aria-hidden); the
 * sentence is the status, read out politely. Under reduced motion the line stops, fully drawn, so it reads as a calm static emblem.
 * No JavaScript and no state: it works in a Server Component and a Client Component. The words are always the caller's, so they say what
 * is really happening: "Checking official records…" only for a real lookup (founder, 14 Dec 2026, prompt window).
 *
 * Sizes: `route` for a forest header, `sm` for an inline lookup (Check an area, the energy certificate), `xs` for the chat's thinking
 * line. Wired in #625: Check an area and the energy certificate lookup (both "Checking official records…") and the chat's
 * "Writing…". `announce={false}` leaves the announcing to a status line the page already has.
 *
 * Not built: the review's route loading state (`(site)/loading.tsx`). A `loading.tsx` wraps each page in a Suspense boundary, and with
 * it Next.js sent every (site) page's HTML as the loader with the page itself in a hidden block that only JavaScript swaps in, so with
 * JavaScript off a visitor saw only the loader (ENERGY-58's no-JavaScript lookup and LAND-22 failed, 14 Dec 2026). Content without
 * JavaScript wins over a route loader; recovery.spec.ts checks that the pages show their content with JavaScript off. Moves between
 * pages show the review's progress hairline instead (PageProgress, FE-121 (2)), which never touches the server HTML.
 */
export type LoaderSize = "route" | "sm" | "xs";

export function VestagraphLoader({
    size = "route",
    label,
    announce = true,
}: {
    size?: LoaderSize;
    label: string;
    /** False when the page already has its own polite status line for this wait (Check an area, the chat), so it is announced once. */
    announce?: boolean;
}) {
    return (
        <div
            role={announce ? "status" : undefined}
            aria-live={announce ? "polite" : undefined}
            className="vg-loader"
            data-size={size}
        >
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
