import { render, screen } from "@testing-library/react";
import { UseInChatGptOrClaude } from "./UseInChatGptOrClaude";

describe("UseInChatGptOrClaude", () => {
    it("has its label, heading, line and a How to connect link", () => {
        render(<UseInChatGptOrClaude />);
        expect(screen.getByText("IN YOUR OWN ASSISTANT")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { name: "Use Vestagraph in ChatGPT or Claude" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "How to connect" })).toHaveAttribute(
            "href",
            "/use-in-chatgpt-or-claude",
        );
    });
});
