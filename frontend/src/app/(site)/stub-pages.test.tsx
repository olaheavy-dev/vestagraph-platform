import { render, screen } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import AboutTheData from "./about-the-data/page";
import UseInChatgptOrClaude from "./use-in-chatgpt-or-claude/page";
import Area from "./area/page";
import Chat from "./chat/page";
import EnergyCertificate from "./energy-certificate/page";

describe.each([
    ["About the data", AboutTheData],
    ["Use in ChatGPT or Claude", UseInChatgptOrClaude],
    ["Check an area", Area],
    ["Ask about an area in the chat", Chat],
    ["Check an energy certificate", EnergyCertificate],
])("stub page %s", (title, Page) => {
    it("has one main heading, a back link and the draft marker from PLACEHOLDERS in the labelled box", () => {
        render(<Page />);
        expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        const text = screen.getByText(PLACEHOLDERS.pageNotBuilt);
        expect(text).toHaveAttribute("data-placeholder");
        // PR-2: the label sits inside the box.
        expect(text.closest("[data-placeholder-box]")).toHaveTextContent("Placeholder · Page");
    });
});
