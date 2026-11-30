import { render, screen } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import AboutTheData from "./about-the-data/page";
import UseInChatgptOrClaude from "./use-in-chatgpt-or-claude/page";
import Area from "./area/page";

describe.each([
    ["About the data", AboutTheData],
    ["Use in ChatGPT or Claude", UseInChatgptOrClaude],
    ["Check an area", Area],
])("stub page %s", (title, Page) => {
    it("has one main heading and the draft marker from PLACEHOLDERS", () => {
        render(<Page />);
        expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
        expect(screen.getByText(PLACEHOLDERS.pageNotBuilt)).toHaveAttribute("data-placeholder");
    });
});
