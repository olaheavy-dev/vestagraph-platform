import { render, screen, within } from "@testing-library/react";
import { verdictWordsIn } from "../../../../e2e/support/verdict-words";
import UseInChatgptOrClaude from "./page";

// Use in ChatGPT or Claude (HOWTO-01 to HOWTO-28 and HOWTO-40; docs/specs/pilot/use-in-chatgpt-or-claude.feature), in the approved
// Papercraft Hero + Visual Stepboard design (docs/reviews/2026-12-12-use-in-chatgpt-or-claude-review.md, #603). The quoted sentences
// are typed here from the specification, so a changed sentence fails.

const disclosure = (name: string) => {
    const summary = screen.getByText(name, { selector: "summary *, summary" });
    return summary.closest("details") as HTMLElement;
};

describe("Use in ChatGPT or Claude page", () => {
    it("page_rendered_hasTheTitleTheLineUnderItTheBackLinkAndThreeTrustChips", () => {
        const { container } = render(<UseInChatgptOrClaude />);
        expect(container.querySelectorAll("h1")).toHaveLength(1);
        expect(
            screen.getByRole("heading", { level: 1, name: "Use in ChatGPT or Claude" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Connect your own ChatGPT or Claude to Vestagraph’s public area and council facts.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        const chips = screen.getByRole("list", { name: "In short" });
        expect(
            within(chips)
                .getAllByRole("listitem")
                .map((li) => li.textContent),
        ).toEqual(["Public area data only", "Read only", "No account or keys"]);
        // FE-121 (1): a plug and a lock as in the approved render, decorative; the third chip has none.
        expect(
            within(chips)
                .getAllByRole("listitem")
                .map((li) => li.querySelector("svg[data-icon]")?.getAttribute("data-icon") ?? null),
        ).toEqual(["plug", "lock", null]);
        for (const svg of chips.querySelectorAll("svg")) {
            expect(svg).toHaveAttribute("aria-hidden", "true");
        }
        // FE-117: the landing's "In development" pill, in the same style (land-pill), while the connection is not live.
        const pill = screen.getByText("In development", { selector: "span" });
        expect(pill).toHaveClass("land-pill");
        expect(pill.closest("[data-page-head]")).not.toBeNull();
        // The draft stub is gone.
        expect(container.querySelector("[data-placeholder-box]")).toBeNull();
    });

    it("hero_rendered_showsTheSpeakingStreetIllustrationWithItsTextAlternative", () => {
        render(<UseInChatgptOrClaude />);
        const art = screen.getByRole("img");
        expect(art).toHaveAttribute("src", "/images/speaking-street.webp");
        expect(art).toHaveAttribute(
            "alt",
            "A miniature terraced street on a speech-bubble-shaped base, with a small paper slip in front of it",
        );
    });

    it("whatVestagraphShares_holdsWhatThisIsAndWhatVestagraphGivesYourAssistant", () => {
        render(<UseInChatgptOrClaude />);
        const box = disclosure("What Vestagraph shares");
        // HOWTO-03.
        expect(box).toHaveTextContent(
            "MCP, the Model Context Protocol, is the standard way an AI app connects to an outside service. Connecting lets your own ChatGPT or Claude look up public area and council facts, with their sources, while you chat.",
        );
        expect(box).toHaveTextContent(
            "Your own ChatGPT or Claude does the AI work, under its own terms; Vestagraph’s server only returns sourced facts. You don’t need this to check an area or a council on Vestagraph.",
        );
        // HOWTO-04: the first line under the heading.
        const gives = within(box).getByRole("heading", {
            level: 3,
            name: "What Vestagraph gives your assistant",
        });
        expect(gives.nextElementSibling).toHaveTextContent(
            "Public area data only, read only. No account and no keys.",
        );
        // HOWTO-05.
        expect(box).toHaveTextContent(
            "For a council: its published figures (population, council tax by band, average rent and price, the affordability ratio, who rents and who owns, connectivity), each with its source, edition and level.",
        );
        // HOWTO-06.
        expect(box).toHaveTextContent(
            "The area card, a map of the nearest places, is an optional widget. Text answers work in every app, because the tools return a readable result without the widget.",
        );
        expect(box).toHaveTextContent(
            "Not known: whether the area card shows in ChatGPT for a server you add yourself.",
        );
        expect(box).toHaveTextContent(
            "Not known: whether the area card shows in Claude for a connector added by address.",
        );
        // HOWTO-07.
        expect(within(box).getByRole("link", { name: /^OpenAI: ChatGPT UI/ })).toHaveAttribute(
            "href",
            "https://developers.openai.com/apps-sdk/build/chatgpt-ui",
        );
        expect(
            within(box).getByRole("link", { name: /^Anthropic: interactive tools in Claude/ }),
        ).toHaveAttribute("href", "https://claude.com/blog/interactive-tools-in-claude");
        expect(
            within(box).getByRole("link", { name: /^Anthropic: fuller in-chat apps/ }),
        ).toHaveAttribute("href", "https://claude.com/blog/interactive-connectors-full-tool");
        // HOWTO-08, a never-statement (it names what the tools do not do), and HOWTO-09 as the last line.
        const never = within(box).getByText(
            "The tools return no cost estimate, no listing and no ranking or verdict of a place.",
        );
        expect(never.closest("[data-never-statement]")).not.toBeNull();
        const paragraphs = box.querySelectorAll("p");
        expect(paragraphs[paragraphs.length - 1]).toHaveTextContent(
            "Vestagraph’s tools return only published figures, each with its source, edition and level. Your assistant’s own wording is outside Vestagraph’s control.",
        );
    });

    it("whatIsKept_listsWhatChatGptMaySendAndWhatVestagraphKeeps", () => {
        render(<UseInChatgptOrClaude />);
        const box = disclosure("What is kept (privacy)");
        // HOWTO-10.
        expect(box).toHaveTextContent("ChatGPT may send, with a tool call:");
        const sent = within(box)
            .getByRole("list", { name: "What ChatGPT may send" })
            .querySelectorAll("li");
        expect([...sent].map((li) => li.textContent)).toEqual([
            "an anonymised user ID",
            "an anonymised conversation ID",
            "an anonymised organisation ID, when there is one",
            "a coarse location hint (city, region, country, time zone, longitude, latitude), which may be missing",
            "an optional device and app hint, which may be missing",
            "the requested language",
        ]);
        expect(
            within(box).getByRole("link", { name: /^OpenAI plugins reference/ }),
        ).toHaveAttribute("href", "https://developers.openai.com/plugins/reference");
        // HOWTO-11.
        expect(box).toHaveTextContent(
            "Vestagraph does not put your postcode, place name or anything else you type in its logs.",
        );
        expect(box).toHaveTextContent(
            "Location and the device hint are hints only and may be missing; Vestagraph works the same without them.",
        );
        // HOWTO-12 and HOWTO-13.
        expect(box).toHaveTextContent(
            "Vestagraph reads these details only to add to anonymous daily totals by tool, host, outcome, city, region, country and language (location and language come from ChatGPT only), then drops them.",
        );
        expect(box).toHaveTextContent(
            "Nothing that identifies you is stored: no user, conversation or organisation ID, no coordinates, no device hint.",
        );
        expect(box).toHaveTextContent("A count below 10 shows as “fewer than 10”.");
        expect(box).toHaveTextContent(
            "When a hidden count could be worked out from a total or another count, that one is hidden too. This is checked automatically before any totals are shown.",
        );
        // HOWTO-14.
        expect(box).toHaveTextContent(
            "Anthropic’s documentation does not say what Claude sends with a tool call beyond the request itself. Connections come from Anthropic’s cloud. Anything Claude sends is dropped, not counted.",
        );
        expect(
            within(box).getByRole("link", { name: /^Claude help: custom connectors/ }),
        ).toHaveAttribute("href", "https://support.claude.com/en/articles/11175166");
    });

    it("whatIsKept_noSentenceSaysVestagraphKeepsAnIdentifier", () => {
        render(<UseInChatgptOrClaude />);
        const keeps = within(disclosure("What is kept (privacy)")).getByRole("heading", {
            level: 3,
            name: "What Vestagraph keeps",
        }).parentElement as HTMLElement;
        // HOWTO-15: a sentence that says Vestagraph keeps or stores something never names a postcode, place name, question or ID,
        // unless it says it is not stored ("Nothing … is stored: no …").
        const sentences = (keeps.textContent ?? "").split(/(?<=[.:])\s+/);
        for (const sentence of sentences) {
            if (
                /\b(keeps?|stores?|stored)\b/i.test(sentence) &&
                !/\b(nothing|no|not)\b/i.test(sentence)
            )
                expect(sentence).not.toMatch(/postcode|place name|question|\bID\b/);
        }
    });

    it("chatGptNotes_sayWhatOpenAiDocumentsAndWhatIsNotKnown", () => {
        render(<UseInChatgptOrClaude />);
        const box = disclosure("ChatGPT setting & plan notes");
        // HOWTO-18.
        expect(box).toHaveTextContent(
            "OpenAI’s current documentation describes adding a server as a plugin. Its text no longer mentions developer mode.",
        );
        expect(
            within(box).getByRole("link", { name: /^OpenAI: Add custom MCP server/ }),
        ).toHaveAttribute(
            "href",
            "https://developers.openai.com/api/docs/guides/custom-mcp-server",
        );
        expect(
            within(box).getByRole("link", { name: /^OpenAI developer mode page/ }),
        ).toHaveAttribute("href", "https://developers.openai.com/api/docs/guides/developer-mode");
        // HOWTO-19.
        const means = within(box).getByRole("heading", { level: 4, name: "What it means" });
        expect(means.nextElementSibling).toHaveTextContent(
            "Not known: whether developer mode still exists for an account, and what switching it on changes. This has not been tested yet.",
        );
        // HOWTO-20.
        const trade = within(box).getByRole("heading", { level: 4, name: "What you trade off" });
        expect(trade.nextElementSibling).toHaveTextContent(
            "OpenAI says: “Only connect to MCP servers you trust.” Write actions need confirmation by default. If you remember an approval for a conversation, later write actions in it may run without asking. Vestagraph’s tools only read.",
        );
        // HOWTO-24.
        expect(box).toHaveTextContent(
            "On Business, only admins and owners can create and publish. On Enterprise and Edu, an admin can give selected members creation rights with the permission “Create plugins with MCPs”, which is off by default in Enterprise workspaces. This is read as a search summary and is still to be confirmed in the real app.",
        );
        expect(box).toHaveTextContent(
            "Not known: whether ChatGPT Free, Plus and Pro can add a server.",
        );
        expect(box).toHaveTextContent(
            "Not known: whether “No authentication” is offered on every plan.",
        );
    });

    it("privacyLink_standsAloneAndOpensThePrivacyNotice", () => {
        render(<UseInChatgptOrClaude />);
        const link = screen.getByRole("link", { name: "Read the privacy notice" });
        expect(link).toHaveAttribute("href", "/privacy");
    });

    it("externalLinks_openInANewTabAndSaySo", () => {
        render(<UseInChatgptOrClaude />);
        const external = screen
            .getAllByRole("link")
            .filter((link) => link.getAttribute("href")?.startsWith("https://"));
        expect(external.length).toBeGreaterThan(0);
        for (const link of external) {
            expect(link).toHaveAttribute("target", "_blank");
            expect(link).toHaveAttribute("rel", "noopener noreferrer");
            expect(link).toHaveTextContent(", opens in a new tab");
        }
    });

    it("page_rendered_quotesNoVerdictWordOutsideANeverStatement", () => {
        const { container } = render(<UseInChatgptOrClaude />);
        const clone = container.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("[data-never-statement]").forEach((el) => el.remove());
        expect(verdictWordsIn(clone.textContent ?? "")).toEqual([]);
    });
});
