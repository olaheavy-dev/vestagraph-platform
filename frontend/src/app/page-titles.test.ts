import { metadata as layout } from "./layout";
import { metadata as aboutTheData } from "./(site)/about-the-data/page";
import { metadata as accessibility } from "./(site)/accessibility/page";
import { metadata as area } from "./(site)/area/page";
import { metadata as chat } from "./(site)/chat/page";
import { metadata as energyCertificate } from "./(site)/energy-certificate/page";
import { metadata as howItWorks } from "./(site)/how-it-works/page";
import { metadata as privacy } from "./(site)/privacy/page";
import { metadata as useInChatGptOrClaude } from "./(site)/use-in-chatgpt-or-claude/page";

// The layout's fonts only work inside Next.js's build, so the test stands in for them.
vi.mock("@/fonts/fonts", () => ({
    bricolage: { variable: "b" },
    geist: { variable: "g" },
    geistMono: { variable: "m" },
}));

// vestagraph-platform#450: each page names itself in the tab and in history (WCAG 2.4.2 Page Titled).
// The wording is the page's h1; the layout's template adds " · Vestagraph".
const pages = [
    ["about-the-data", aboutTheData, "About the data"],
    ["accessibility", accessibility, "Accessibility"],
    ["area", area, "Check an area"],
    ["chat", chat, "Ask about an area in the chat"],
    ["energy-certificate", energyCertificate, "Check an energy certificate"],
    ["how-it-works", howItWorks, "How it works"],
    ["privacy", privacy, "Privacy notice"],
    ["use-in-chatgpt-or-claude", useInChatGptOrClaude, "Use in ChatGPT or Claude"],
] as const;

describe("page titles", () => {
    it("the root layout gives the landing page 'Vestagraph' and the others a template", () => {
        expect(layout.title).toEqual({ default: "Vestagraph", template: "%s · Vestagraph" });
    });

    it.each(pages)("%s has its own title", (_name, metadata, title) => {
        expect(metadata.title).toBe(title);
    });
});
