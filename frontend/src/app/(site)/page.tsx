import { ComingNext } from "@/components/landing/ComingNext";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { HowToReadAResult } from "@/components/landing/HowToReadAResult";
import { Questions } from "@/components/landing/Questions";
import { SourceWall } from "@/components/landing/SourceWall";
import { UseInChatGptOrClaude } from "@/components/landing/UseInChatGptOrClaude";

// The landing, in the order of the information architecture: the promise with the search box, Data from, How it works, How to
// read a result, Use in ChatGPT or Claude, Coming next, Questions. The hero map (LAND-07) and the photo band wait.
export default function Home() {
    return (
        <>
            <Hero />
            <SourceWall />
            <HowItWorks />
            <HowToReadAResult />
            <UseInChatGptOrClaude />
            <ComingNext />
            <Questions />
        </>
    );
}
