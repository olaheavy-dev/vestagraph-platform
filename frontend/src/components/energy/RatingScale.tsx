import type { Rating } from "@/lib/fixtures/types/generated-energy-certificate-result";
import { isMissing } from "@/lib/energy/view";

// The register's A to G scale, with the certificate's Current and Potential scores pinned on their own bands (ENERGY-11). It repeats the
// headline above it, so it is hidden from screen readers. The bars' lengths are drawing only, not figures. The bands' score ranges are not
// drawn: no cited table of them is in the reference data yet (rule 3; a founder question in the pull request).
const BANDS = ["A", "B", "C", "D", "E", "F", "G"] as const;

function Marker({
    rating,
    band,
    kind,
}: {
    rating: Rating;
    band: string;
    kind: "current" | "potential";
}) {
    if (isMissing(rating) || rating.band !== band) return <span className="epc-scale-cell" />;
    return (
        <span className="epc-scale-cell">
            <span className={`epc-marker epc-marker-${kind}`}>{rating.score}</span>
        </span>
    );
}

export function RatingScale({ current, potential }: { current: Rating; potential: Rating }) {
    return (
        <div className="epc-scale" aria-hidden="true" data-specimen="">
            <div className="epc-scale-head">
                <span>Band</span>
                <span className="epc-scale-cell">Current</span>
                <span className="epc-scale-cell">Potential</span>
            </div>
            {BANDS.map((band, index) => (
                <div key={band} className="epc-scale-row">
                    <span className="epc-scale-bar-track">
                        <span
                            className={`epc-scale-bar epc-band-${band.toLowerCase()}`}
                            style={{ width: `${40 + index * 10}%` }}
                        >
                            {band}
                        </span>
                    </span>
                    <Marker rating={current} band={band} kind="current" />
                    <Marker rating={potential} band={band} kind="potential" />
                </div>
            ))}
        </div>
    );
}
