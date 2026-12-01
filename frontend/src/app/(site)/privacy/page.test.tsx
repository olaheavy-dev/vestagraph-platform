import { render, screen, within } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import Privacy from "./page";

// Privacy notice, board parity (PR-4 to PR-6, PRW-6, PRW-7; founder W6-2). The 48 approved sentences stay; the board's run-in
// leads, list, placeholder labels and arrow links are added. PRW-10 and PRW-13 (the board's old Maps text and "Frankfurt") are never used.
describe("Privacy notice page", () => {
    it("page_rendered_namesLondonAndNeverFrankfurt_PRW13", () => {
        render(<Privacy />);
        const text = document.body.textContent ?? "";
        expect(text).toContain("Neon database (London)");
        expect(text).not.toMatch(/Frankfurt/);
    });

    it("page_rendered_keepsTheMapsSectionAsDecidedInFe75_PRW10", () => {
        render(<Privacy />);
        const maps = screen.getByRole("region", { name: "Maps" });
        // FE-75 (29 Nov 2026): a larger screen loads the map with the result; a phone loads it on "Show map".
        expect(maps).toHaveTextContent("On a larger screen, such as a laptop or desktop computer");
        expect(maps).toHaveTextContent("it loads only when you choose “Show map”");
    });

    it("page_rendered_listsTheThreeRememberChoicesAsAList_PR4", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Remembering things on your device" });
        const items = within(within(region).getByRole("list"))
            .getAllByRole("listitem")
            .map((li) => li.textContent);
        expect(items).toEqual([
            "“Remember postcodes on this device”",
            "“Remember councils on this device”",
            "“Remember these on this device” (the limits you set in priorities)",
        ]);
    });

    it("page_rendered_leadsTheFourChatParagraphsWithTheBoardsRunInLeads_PR5", () => {
        render(<Privacy />);
        const chat = screen.getByRole("region", { name: "The chat" });
        const leads = Array.from(chat.querySelectorAll("p > strong")).map((s) => s.textContent);
        expect(leads).toEqual([
            "Who handles your messages.",
            "What we keep.",
            "Your IP address.",
            "Why, and on what basis.",
        ]);
        for (const strong of chat.querySelectorAll("p > strong")) {
            // The lead opens its paragraph.
            expect(strong.parentElement!.firstElementChild).toBe(strong);
        }
    });

    it("page_rendered_putsTheTwoPageLinksOnTheirOwnLinesAsArrowLinks_PR6", () => {
        render(<Privacy />);
        for (const [name, section] of [
            ["About the data", "Links to other sites"],
            ["Use in ChatGPT or Claude", "Using Vestagraph in ChatGPT or Claude"],
        ] as const) {
            const region = screen.getByRole("region", { name: section });
            const link = within(region).getByRole("link", { name });
            expect(link.className).toContain("arrow-link");
            expect(link.parentElement).toBe(region);
            expect(link).toHaveTextContent(`${name} →`);
        }
    });

    it("page_rendered_labelsEveryPlaceholderBoxInsideItAndKeepsTheExactText_PR2", () => {
        render(<Privacy />);
        const texts = Array.from(document.querySelectorAll("[data-placeholder]:not([data-draft])"));
        expect(texts).toHaveLength(12);
        for (const text of texts) {
            expect(text.textContent).toBe(PLACEHOLDERS.legalToWrite);
            const label = text
                .closest("[data-placeholder-box]")!
                .querySelector("[data-placeholder-label]")!;
            expect(label.textContent).toMatch(/^Placeholder · \S/);
        }
        const draft = document.querySelector("[data-placeholder][data-draft]")!;
        expect(draft.textContent).toBe(PLACEHOLDERS.draftWording);
        expect(
            draft.closest("[data-placeholder-box]")!.querySelector("[data-placeholder-label]"),
        ).toHaveTextContent("Draft");
    });

    it("page_rendered_dropsTheTwoPointerSentencesAndKeepsTheArrowLinks_FE101", () => {
        render(<Privacy />);
        const text = document.body.textContent ?? "";
        expect(text).not.toContain("The sources of the facts are in About the data.");
        expect(text).not.toContain("How to connect them is at Use in ChatGPT or Claude.");
        expect(screen.getByRole("link", { name: "About the data" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Use in ChatGPT or Claude" })).toBeInTheDocument();
    });

    it("page_rendered_putsTheDraftLineStraightAfterTheChatHeading_PR3", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", {
            name: "Using Vestagraph in ChatGPT or Claude",
        });
        const heading = within(region).getByRole("heading", { level: 2 });
        expect(heading.nextElementSibling).toHaveAttribute("data-placeholder-box");
        expect(heading.nextElementSibling!.querySelector("[data-placeholder]")).toHaveAttribute(
            "data-draft",
        );
    });

    it("page_rendered_labelsTheHostingBoxAsTheKindOfServiceNotAProvider_FE101", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Hosting and security" });
        expect(region.querySelector("[data-placeholder-label]")).toHaveTextContent(
            "Placeholder · hosting and security services",
        );
    });
});
