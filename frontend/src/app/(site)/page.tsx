import { ComingNext } from "@/components/landing/ComingNext";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { HowToReadAResult } from "@/components/landing/HowToReadAResult";
import { Questions } from "@/components/landing/Questions";
import { SourceWall } from "@/components/landing/SourceWall";
import { UseInChatGptOrClaude } from "@/components/landing/UseInChatGptOrClaude";

// The landing, as the approved v2 design review has it (docs/reviews/2026-12-11-landing-page-review.md; issue #581; founder decision
// FE-111). Three deliberate surfaces, not seven stripes: the forest atlas cover (the hero, with the energy certificate bar), the warm
// paper reading canvas (the evidence example, the sources, How it works and the street photo, and Questions) and the quiet linen or
// slate showcase band (Use in ChatGPT or Claude, and Coming next). The order answers a first visitor's three questions: can I check my
// area (search), what will I see (sample, then the evidence example) and where do the facts come from (sources). The `landing` class
// scopes every surface rule to this page (styles/landing.css).
export default function Home() {
    return (
        <div className="landing" data-landing>
            <Hero />
            <div className="land-paper" data-surface="paper">
                <HowToReadAResult />
                <SourceWall />
                <HowItWorks />
            </div>
            <div className="land-showcase" data-surface="showcase">
                <UseInChatGptOrClaude />
                <ComingNext />
            </div>
            <div className="land-paper" data-surface="paper">
                <Questions />
            </div>
        </div>
    );
}
