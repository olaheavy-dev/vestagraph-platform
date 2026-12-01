import { Band } from "@/components/layout/Band";
import { Container } from "@/components/layout/Container";
import { ComingNext } from "@/components/landing/ComingNext";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { HowToReadAResult } from "@/components/landing/HowToReadAResult";
import { PhotoBand } from "@/components/landing/PhotoBand";
import { Questions } from "@/components/landing/Questions";
import { SourceWall } from "@/components/landing/SourceWall";
import { UseInChatGptOrClaude } from "@/components/landing/UseInChatGptOrClaude";

// The landing, in the order of the information architecture and the boards' bands (L-26): the promise with the search box and
// Data from, on the page colour (the shell paints the radiance behind them); a cream band with How it works and the street
// photo; How to read a result; Use in ChatGPT or Claude; and a cream band with Coming next and Questions. The hero map waits.
export default function Home() {
    return (
        <>
            <Band tone="page">
                <Hero />
                <SourceWall />
            </Band>
            <Band tone="cream" hairlines>
                <HowItWorks />
                <Container width="landing">
                    <PhotoBand
                        src="/images/01-terraced-street"
                        widths={[800, 1600]}
                        alt="Illustrative photo: a terraced street of brick houses in early evening light"
                        height={440}
                        objectPosition="50% 60%"
                    />
                </Container>
            </Band>
            <Band tone="page">
                <HowToReadAResult />
            </Band>
            <Band tone="page">
                <UseInChatGptOrClaude />
            </Band>
            <Band tone="cream" hairlines>
                <ComingNext />
                <Questions />
            </Band>
        </>
    );
}
