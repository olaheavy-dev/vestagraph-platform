import { render, screen } from "@testing-library/react";
import { ASSISTANT_ART_ALT, UseInChatGptOrClaude } from "./UseInChatGptOrClaude";

describe("UseInChatGptOrClaude", () => {
    it("has no uppercase label, and its heading, line and a How to connect link", () => {
        render(<UseInChatGptOrClaude />);
        expect(screen.queryByText("IN YOUR OWN ASSISTANT")).toBeNull();
        expect(
            screen.getByText(
                "Bring Vestagraph’s sourced area and council facts directly into your own ChatGPT or Claude conversations.",
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { name: "Use Vestagraph in ChatGPT or Claude" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "How to connect" })).toHaveAttribute(
            "href",
            "/use-in-chatgpt-or-claude",
        );
    });

    it("is a borderless row with a quiet outline button and an In development note (#581)", () => {
        const { container } = render(<UseInChatGptOrClaude />);
        expect(container.querySelector(".surface-panel, .surface-card")).toBeNull();
        const button = screen.getByRole("link", { name: "How to connect" });
        expect(button).toHaveClass("land-outline-button");
        expect(button).not.toHaveClass("btn-primary");
        expect(screen.getByText("In development")).toBeInTheDocument();
    });

    it("floats the speaking street on the band itself, with a name and no box (#581)", () => {
        const { container } = render(<UseInChatGptOrClaude />);
        const img = screen.getByRole("img", { name: ASSISTANT_ART_ALT });
        expect(img).toHaveAttribute("src", "/images/speaking-street.webp");
        expect(img.closest("div")!.className).not.toMatch(/bg-|rounded|border/);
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
