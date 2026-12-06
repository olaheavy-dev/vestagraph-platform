import { render, screen } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { Hero } from "./Hero";

describe("Hero", () => {
    it("Hero_default_hasTheHeadlineTheSublineAndOneSearchBox", () => {
        render(<Hero />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Know what’s around a home, then decide.",
        );
        expect(screen.getByLabelText("Postcode, town or city")).toBeInTheDocument();
        expect(screen.getByText(/Schools, transport, shops, parks/)).toBeInTheDocument();
    });

    it("Hero_default_putsTheSearchBoxBeforeTheLinksTheEnergyBlockAndTheMap", () => {
        const { container } = render(<Hero />);
        const order = [
            "h1",
            "form[role=search], form",
            "a[href='/area#sample']",
            "a[href='/energy-certificate']",
            "svg[role=img]",
        ].map((selector) => container.querySelector(selector)!);
        for (let i = 1; i < order.length; i++) {
            expect(
                order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
                `element ${i}`,
            ).toBeTruthy();
        }
    });

    it("Hero_default_linksTheChatAndTheEnergyCertificateStubsWithoutAnyText", () => {
        render(<Hero />);
        const chat = screen.getByRole("link", { name: /^Ask about an area in the chat\s?,\s?AI$/ });
        expect(chat).toHaveAttribute("href", "/chat");
        const energy = screen.getByRole("link", { name: "Check an energy certificate" });
        expect(energy).toHaveAttribute("href", "/energy-certificate");
        expect(energy).toHaveAccessibleDescription(
            "Have a certificate number? See what that home’s energy certificate says.",
        );
    });

    it("Hero_default_endsTheLeftColumnWithTheEnglandLine", () => {
        render(<Hero />);
        const line = screen.getByText(/^England only for now/);
        const energy = screen.getByRole("link", { name: "Check an energy certificate" });
        expect(
            energy.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("Hero_default_putsRecentPostcodesUnderTheEnglandLineAndKeepsTheSearchBoxFirst (LAND-22)", async () => {
        const { container } = render(<Hero />);
        await act(async () => {});
        const line = screen.getByText(/^England only for now/);
        const panel = screen.getByRole("heading", { name: "Remember postcodes on this device" });
        expect(line.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const first = container.querySelector("input, button, a[href]");
        expect(first).toBe(screen.getByLabelText("Postcode, town or city"));
        expect(window.localStorage.length).toBe(0);
    });
});

// Rule 2: no distance or count is typed in the hero's components; they come from the generated files.
describe("the hero components", () => {
    const files = readdirSync(__dirname).filter(
        (name) => /^Hero.*\.tsx$/.test(name) && !name.endsWith(".test.tsx"),
    );
    it("heroComponents_source_typeNoDistance", () => {
        expect(files.length).toBeGreaterThanOrEqual(3);
        for (const file of files) {
            const text = readFileSync(join(__dirname, file), "utf8");
            expect(text, file).not.toMatch(/\d[\d,]*\s?m\b/);
        }
    });
});
