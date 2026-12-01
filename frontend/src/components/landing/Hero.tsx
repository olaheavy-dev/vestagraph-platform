import { SearchBox } from "./SearchBox";
import { Container } from "@/components/layout/Container";

// The promise with the search box (LAND-01, LAND-17). The headline wording lives on the canvas boards, which could not be read,
// so the existing "Vestagraph" heading stays; the subline is LAND-17's. The hero map and its nearest-places card are deferred
// (LAND-06 and LAND-07: no recorded map image, and no rule for the nearest places).
export function Hero() {
    return (
        <section className="px-4 py-10 md:px-8">
            <Container width="landing" className="flex flex-col items-start gap-6">
                <h1 className="type-display">Vestagraph</h1>
                <p className="max-w-3xl text-lg">
                    Schools, transport, shops, parks, health, places of worship, flood risk and
                    recorded crime for any postcode in England, and each council’s published
                    figures. Free, no account
                    <span className="hidden md:inline">
                        , and every fact shows where it came from
                    </span>
                    .
                </p>
                <SearchBox />
            </Container>
        </section>
    );
}
