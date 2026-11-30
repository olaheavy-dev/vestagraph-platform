import { render, screen } from "@testing-library/react";
import { ComingNext } from "./ComingNext";
import { HowItWorks } from "./HowItWorks";
import { Questions } from "./Questions";
import { UseInChatGptOrClaude } from "./UseInChatGptOrClaude";

describe("ComingNext", () => {
    it("says not available yet and offers no control (LAND-05)", () => {
        const { container } = render(<ComingNext />);
        expect(
            screen.getByRole("heading", { name: "Coming next, with a free account" }),
        ).toBeInTheDocument();
        expect(screen.getAllByText("not available yet").length).toBeGreaterThan(0);
        expect(container.querySelector("a, button, input, select, textarea")).toBeNull();
    });
});

describe("HowItWorks", () => {
    it("reads as LAND-18 and links How it works (LAND-26)", () => {
        render(<HowItWorks />);
        expect(screen.getByText("Type a postcode or town")).toBeInTheDocument();
        expect(
            screen.getByText(
                "Any postcode, town or city in England. No account, nothing to install.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("See what’s around")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "More on how it works" })).toHaveAttribute(
            "href",
            "/how-it-works",
        );
    });
});

describe("Questions", () => {
    it("answers Do you keep my search? (LAND-19)", () => {
        render(<Questions />);
        expect(screen.getByText("Do you keep my search?")).toBeInTheDocument();
        expect(
            screen.getByText(
                "No. What you type, a postcode or a place name, is only used to show your result. We don’t keep it or link it to you.",
            ),
        ).toBeInTheDocument();
    });
});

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
