import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StepBoard } from "./StepBoard";

// The stepboard of "Use in ChatGPT or Claude" (HOWTO-21 to HOWTO-28; approved review 2026-12-12, #603). The step sentences are typed
// here from docs/specs/pilot/use-in-chatgpt-or-claude.feature, not read from the component's data, so a changed step fails.

const CHATGPT_STEPS = [
    "Go to ChatGPT Plugins (chatgpt.com/plugins).",
    "Select the plus button, then “Add custom MCP server”.",
    "Enter a name and, under Connection, the server address.",
    // HOWTO-23, word for word.
    "Under authentication, choose “No authentication”. OpenAI lists it with OAuth as an authentication option.",
    "Review the risk warning and select “I understand and want to continue”, then “Create as a plugin”.",
    "Install it, then start a new conversation with the plugin enabled.",
];

const CLAUDE_STEPS = [
    // HOWTO-25 step 1, word for word.
    "On Free, Pro, Max or Ultra: open Customize, then Connectors, then Add, then “Add custom connector”.",
    "Enter a name and the server address, then select Continue.",
    "Choose the authentication option “No sign-in”, then Add, then Connect if shown.",
    // HOWTO-26.
    "On Team and Enterprise, an Owner (on Enterprise, also a member with a custom role that can manage libraries) adds it in Organization settings, then Connectors, then Add, Custom, Web. Members then select Connect under Customize, then Connectors.",
];

const stepTexts = (panel: HTMLElement) =>
    within(panel)
        .getAllByRole("listitem")
        .map((item) => item.querySelector("[data-step-text]")?.textContent);

describe("StepBoard", () => {
    it("stepBoard_rendered_showsATablistWithChatGptChosenAndItsSixStepsInOrder", () => {
        render(<StepBoard serverAddress={null} />);
        const tablist = screen.getByRole("tablist", { name: "Choose your assistant app" });
        const tabs = within(tablist).getAllByRole("tab");
        expect(tabs.map((tab) => tab.textContent)).toEqual(["ChatGPT 6 steps", "Claude 4 steps"]);
        expect(tabs[0]).toHaveAttribute("aria-selected", "true");
        expect(tabs[1]).toHaveAttribute("aria-selected", "false");
        const panel = screen.getByRole("tabpanel");
        expect(panel).toHaveAttribute("aria-labelledby", tabs[0]!.id);
        expect(
            within(panel).getByRole("heading", { level: 2, name: "Connect in ChatGPT" }),
        ).toBeInTheDocument();
        // An ordered list, so a screen reader hears 1 to 6 (HOWTO-21).
        expect(within(panel).getByRole("list").tagName).toBe("OL");
        expect(stepTexts(panel)).toEqual(CHATGPT_STEPS);
    });

    it("claudeTab_chosen_showsItsFourStepsAndTheClaudeNoteWithItsTwoLinks", () => {
        render(<StepBoard serverAddress={null} />);
        fireEvent.click(screen.getByRole("tab", { name: /^Claude/ }));
        const panel = screen.getByRole("tabpanel");
        expect(screen.getByRole("tab", { name: /^Claude/ })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        expect(
            within(panel).getByRole("heading", { level: 2, name: "Connect in Claude" }),
        ).toBeInTheDocument();
        expect(stepTexts(panel)).toEqual(CLAUDE_STEPS);
        // HOWTO-27.
        expect(panel).toHaveTextContent(
            "On the free plan, Claude allows one custom connector. Claude connects from Anthropic’s cloud, so the server address must be public HTTPS on port 443. Anthropic warns that Claude can access and perform actions within the services you connect.",
        );
        expect(
            within(panel).getByRole("link", { name: /^Claude: custom connectors/ }),
        ).toHaveAttribute("href", "https://claude.com/docs/connectors/custom/remote-mcp");
        expect(
            within(panel).getByRole("link", { name: /^Claude help: custom connectors/ }),
        ).toHaveAttribute("href", "https://support.claude.com/en/articles/11175166");
    });

    it("tabs_arrowKeys_moveTheChoiceAndFocusBetweenTheTwoApps", () => {
        render(<StepBoard serverAddress={null} />);
        const [chatgpt, claude] = screen.getAllByRole("tab");
        expect(chatgpt).toHaveAttribute("tabindex", "0");
        expect(claude).toHaveAttribute("tabindex", "-1");
        chatgpt!.focus();
        fireEvent.keyDown(chatgpt!, { key: "ArrowRight" });
        expect(claude).toHaveFocus();
        expect(claude).toHaveAttribute("aria-selected", "true");
        expect(claude).toHaveAttribute("tabindex", "0");
        fireEvent.keyDown(claude!, { key: "ArrowRight" });
        expect(chatgpt).toHaveFocus();
        fireEvent.keyDown(chatgpt!, { key: "End" });
        expect(claude).toHaveFocus();
        fireEvent.keyDown(claude!, { key: "Home" });
        expect(chatgpt).toHaveAttribute("aria-selected", "true");
    });

    it("eachPanel_endsWithTryAQuestionAndNoQuestionUntilOneIsTested", () => {
        render(<StepBoard serverAddress={null} />);
        for (const name of [/^ChatGPT/, /^Claude/]) {
            fireEvent.click(screen.getByRole("tab", { name }));
            const tryBar = within(screen.getByRole("tabpanel")).getByText("Try a question:");
            const bar = tryBar.closest("[data-try-question]") as HTMLElement;
            expect(bar).toHaveTextContent(
                "Try a question: An example question will appear here once tested against the live tools.",
            );
            // HOWTO-28: no question until it has been run against the tools.
            expect(bar.textContent).not.toContain("?");
        }
    });

    it("serverAddress_notPublished_saysPublishedWhenLiveAndOffersNoCopy", () => {
        render(<StepBoard serverAddress={null} />);
        expect(screen.getByText("Server address:")).toBeInTheDocument();
        expect(screen.getByText("published when live")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Copy/ })).toBeNull();
        // HOWTO-22: no address shown before the server is built.
        expect(document.body.textContent).not.toMatch(/https:\/\//);
    });

    it("serverAddress_published_showsItOnceAndCopyChangesToCopied", async () => {
        vi.useFakeTimers();
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", {
            value: { writeText },
            configurable: true,
        });
        try {
            render(<StepBoard serverAddress="https://example.test/mcp" />);
            expect(screen.getAllByText("https://example.test/mcp")).toHaveLength(1);
            const copy = screen.getByRole("button", { name: "Copy the server address" });
            await act(async () => {
                fireEvent.click(copy);
            });
            expect(writeText).toHaveBeenCalledWith("https://example.test/mcp");
            expect(copy).toHaveTextContent("Copied");
            // The accessible name follows the visible word (WCAG 2.5.3).
            expect(copy).toHaveAccessibleName("Copied");
            expect(screen.getByRole("status")).toHaveTextContent("Server address copied");
            act(() => {
                vi.advanceTimersByTime(2000);
            });
            expect(copy).toHaveAccessibleName("Copy the server address");
            expect(copy).not.toHaveTextContent("Copied");
        } finally {
            vi.useRealTimers();
        }
    });

    it("stepCards_eachHaveANumberBadgeTitleAndADecorativeCue", () => {
        render(<StepBoard serverAddress={null} />);
        const panel = screen.getByRole("tabpanel");
        const items = within(panel).getAllByRole("listitem");
        expect(items.map((item) => item.querySelector("[data-step-badge]")?.textContent)).toEqual([
            "01",
            "02",
            "03",
            "04",
            "05",
            "06",
        ]);
        for (const item of items) {
            expect(within(item).getByRole("heading", { level: 3 })).toBeInTheDocument();
            // The badge and the cue repeat what the list number and the sentence say, so a screen reader skips them.
            expect(item.querySelector("[data-step-badge]")).toHaveAttribute("aria-hidden", "true");
            expect(item.querySelector("[data-step-cue]")).toHaveAttribute("aria-hidden", "true");
        }
    });

    it("panels_rendered_bothExistTheOtherIsHiddenAndTheChosenIsATabStop", () => {
        const { container } = render(<StepBoard serverAddress={null} />);
        const panels = container.querySelectorAll('[role="tabpanel"]');
        expect(panels).toHaveLength(2);
        for (const tab of screen.getAllByRole("tab")) {
            expect(container.querySelector(`#${tab.getAttribute("aria-controls")}`)).not.toBeNull();
        }
        expect(container.querySelector("#howto-panel-chatgpt")).not.toHaveAttribute("hidden");
        expect(container.querySelector("#howto-panel-claude")).toHaveAttribute("hidden");
        expect(screen.getByRole("tabpanel")).toHaveAttribute("tabindex", "0");
    });

    it("cards_onArrival_doNotAnimateAndRevealOnlyAfterTheAppChanges", () => {
        const { container } = render(<StepBoard serverAddress={null} />);
        const grids = () => [...container.querySelectorAll("ol[data-reveal]")];
        // Still on arrival (founder, 13 Dec 2026, on #603).
        expect(grids().map((grid) => grid.getAttribute("data-reveal"))).toEqual(["false", "false"]);
        fireEvent.click(screen.getByRole("tab", { name: /^Claude/ }));
        expect(grids().map((grid) => grid.getAttribute("data-reveal"))).toEqual(["true", "true"]);
        // Choosing the tab already chosen changes nothing.
        cleanup();
        const again = render(<StepBoard serverAddress={null} />);
        fireEvent.click(screen.getByRole("tab", { name: /^ChatGPT/ }));
        expect(again.container.querySelector("ol[data-reveal]")).toHaveAttribute(
            "data-reveal",
            "false",
        );
    });
});
