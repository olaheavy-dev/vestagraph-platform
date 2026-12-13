import { SearchBox } from "./SearchBox";
import { HeroEnergy, HeroLinks } from "./HeroLinks";
import { HeroMap } from "./HeroMap";
import { LandingRecentPostcodes } from "@/components/recent/LandingRecentPostcodes";
import { HeroMapArt } from "@/components/art/HeroMapArt";
import { Container } from "@/components/layout/Container";
import { heroPlaces, samplePostcode } from "@/lib/hero-places";

// The forest atlas cover (board Landing; LAND-01, LAND-06, LAND-07, LAND-17; founder, 30 Nov 2026, W3-1: "Know what’s around a home,
// then decide."; v2 design review, 12 Dec 2026, issue #581): the scope line, the headline with one clay underline, the shorter
// introduction, the search bar and its links on the left, and the sample sheet on the right from the `xl` breakpoint (the boards' 1280).
// Below that one column: text, search, links, then the sheet (its map and list side by side from `md`). The energy certificate link
// is the cover's bottom bar. The sample's postcode and places come from the generated files through heroPlaces (rule 2).
export function Hero() {
    const postcode = samplePostcode();
    const places = heroPlaces(postcode);
    return (
        <div className="land-hero">
            <Container
                width="landing"
                className="grid grid-cols-1 items-center gap-8 pt-8 pb-10 md:pt-12 md:pb-14 xl:grid-cols-[minmax(0,1fr)_520px] xl:gap-16 xl:pt-16 xl:pb-16"
            >
                <div className="land-copy rise flex flex-col gap-5 md:gap-6">
                    <p className="land-scope">
                        England only for now. Free, with no account.
                        <span className="hidden md:inline">
                            {" "}
                            Wales, Scotland and Northern Ireland aren’t covered yet.
                        </span>
                    </p>
                    <h1 className="type-display land-title">
                        Know what’s around a home,{" "}
                        <span className="land-underline">then decide.</span>
                    </h1>
                    <p className="land-subline">
                        Explore schools, transport and daily life around a postcode, with a named
                        public source for every fact.
                    </p>
                    <SearchBox />
                    <HeroLinks />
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
            <HeroEnergy />
        </div>
    );
}
