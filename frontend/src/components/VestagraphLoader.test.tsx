import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";

import { VestagraphLoader } from "./VestagraphLoader";

const css = readFileSync(join(__dirname, "../styles/loader.css"), "utf8");

describe("VestagraphLoader (#608)", () => {
    it("is a polite status with the caller's words, route-sized by default", () => {
        render(<VestagraphLoader label="Loading the page…" />);
        const status = screen.getByRole("status");
        expect(status).toHaveAttribute("aria-live", "polite");
        expect(status).toHaveTextContent("Loading the page…");
        expect(status).toHaveAttribute("data-size", "route");
    });

    it("has no default words, so no caller can claim a check it is not doing", () => {
        const source = readFileSync(join(__dirname, "VestagraphLoader.tsx"), "utf8");
        expect(source).not.toMatch(/label\s*=\s*"/);
    });

    it("takes its own words and size, and the roofline drawing is hidden from screen readers", () => {
        render(<VestagraphLoader size="sm" label="Looking up NB1 4XY…" />);
        const status = screen.getByRole("status");
        expect(status).toHaveTextContent("Looking up NB1 4XY…");
        expect(status).toHaveAttribute("data-size", "sm");
        const svg = status.querySelector("svg")!;
        expect(svg).toHaveAttribute("aria-hidden", "true");
        expect(svg.querySelector(".vg-loader-trace")).not.toBeNull();
        expect(svg.querySelector(".vg-loader-window")).not.toBeNull();
    });

    it("has an xs size for the chat", () => {
        render(<VestagraphLoader size="xs" label="Checking sources for this area…" />);
        expect(screen.getByRole("status")).toHaveAttribute("data-size", "xs");
    });

    it("animates the trace and stops every animation under reduced motion", () => {
        expect(css).toMatch(/\.vg-loader-trace\s*\{[^}]*animation:\s*vg-loader-trace/);
        const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css);
        expect(reduced).not.toBeNull();
        expect(reduced![1]).toMatch(/\.vg-loader-trace[\s\S]*animation:\s*none/);
        expect(reduced![1]).toMatch(/\.vg-loader-progress[\s\S]*animation:\s*none/);
        expect(reduced![1]).toMatch(/\.vg-skeleton[\s\S]*animation:\s*none/);
    });
});
