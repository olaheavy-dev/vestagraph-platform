import { render, screen } from "@testing-library/react";
import { ASSISTANT_ART_LABEL } from "@/components/art/AssistantArt";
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

    it("is a panel with the glowing main button, as drawn (L-19, W5-4)", () => {
        const { container } = render(<UseInChatGptOrClaude />);
        expect(container.querySelector("section .surface-panel")).not.toBeNull();
        expect(screen.getByRole("link", { name: "How to connect" })).toHaveClass("btn-primary");
    });

    it("shows the scene with its name and keeps its band from the page (L-20, L-26)", () => {
        const { container } = render(<UseInChatGptOrClaude />);
        expect(screen.getByRole("img", { name: ASSISTANT_ART_LABEL })).toBeInTheDocument();
        expect(container.querySelector(".bg-band")).toBeNull();
    });

    it("keeps the small print", () => {
        render(<UseInChatGptOrClaude />);
        expect(
            screen.getByText(
                "Your assistant app sees what it sends us. We keep only anonymous daily totals, shown as “fewer than 10” below 10.",
            ),
        ).toBeInTheDocument();
    });
});
