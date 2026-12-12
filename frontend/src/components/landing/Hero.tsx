import { SearchBox } from "./SearchBox";
import { HeroLinks } from "./HeroLinks";
import { HeroMap } from "./HeroMap";
import { LandingRecentPostcodes } from "@/components/recent/LandingRecentPostcodes";
import { HeroMapArt } from "@/components/art/HeroMapArt";
import { Container } from "@/components/layout/Container";
import { heroPlaces, samplePostcode } from "@/lib/hero-places";

// The promise with the search box, and the sample map beside it (board Landing; LAND-01, LAND-06, LAND-07, LAND-17; founder, 30 Nov 2026,
// W3-1: "Know what’s around a home, then decide."). Two columns from the `xl` breakpoint (the boards' 1280): the text on the left, the
// 560 wide map panel on the right. Below that one column: headline, subline, search, links, energy block, England line, then the map.
// The hero's postcode is the sample's; its places come from the generated files through heroPlaces (rule 2).

// The page's first band (page.tsx) holds the hero and Data from, so the hero is not a band of its own (L-26).
export function Hero() {
    const postcode = samplePostcode();
    const places = heroPlaces(postcode);
    return (
        <div className="pt-4 pb-10 md:pt-8 md:pb-16">
            <Container
                width="landing"
                className="grid grid-cols-1 items-center gap-6 md:gap-8 xl:grid-cols-[minmax(0,1fr)_560px] xl:gap-12"
            >
                <div className="rise flex flex-col gap-3 md:gap-6">
                    <h1 className="type-display">Know what’s around a home, then decide.</h1>
                    <p className="m-0 max-w-[520px] text-base leading-[1.55] text-(--color-text-secondary) md:text-lg">
                        Schools, transport, shops, parks, health, places of worship, flood risk and
                        recorded crime for any postcode in England, and each council’s published
                        figures. Free, no account
                        <span className="hidden md:inline">
                            , and every fact shows where it came from
                        </span>
                        .
                    </p>
                    <SearchBox />
                    <HeroLinks />
                    <p className="m-0 text-sm text-(--color-text-tertiary)">
                        England only for now
                        <span className="hidden md:inline">
                            . Wales, Scotland and Northern Ireland aren{"’"}t covered yet.
                        </span>
                    </p>
                    <LandingRecentPostcodes />
                </div>
                <div className="rise rise-d2">
                    <HeroMap
                        places={places}
                        postcode={postcode ?? "Not known"}
                        art={{
                            phone: <HeroMapArt variant="phone" />,
                            desktop: <HeroMapArt variant="desktop" />,
                        }}
                    />
                </div>
            </Container>
        </div>
    );
}
