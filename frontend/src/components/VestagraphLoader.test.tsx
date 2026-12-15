import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";

import { VestagraphLoader } from "./VestagraphLoader";

const css = readFileSync(join(__dirname, "../styles/loader.css"), "utf8");

describe("VestagraphLoader (#608)", () => {
    it("is a polite status with the caller's words, route-sized by default", () => {
        render(<VestagraphLoader label="Checking official records…" />);
        const status = screen.getByRole("status");
        expect(status).toHaveAttribute("aria-live", "polite");
        expect(status).toHaveTextContent("Checking official records…");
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

    it("can be silent when the page already has its own status line (#625)", () => {
        const { container } = render(
            <VestagraphLoader size="sm" label="Checking official records…" announce={false} />,
        );
        expect(screen.queryByRole("status")).toBeNull();
        expect(container.querySelector("[aria-live]")).toBeNull();
        expect(container).toHaveTextContent("Checking official records…");
    });

    it("animates the trace and stops it under reduced motion", () => {
        expect(css).toMatch(/\.vg-loader-trace\s*\{[^}]*animation:\s*vg-loader-trace/);
        const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css);
        expect(reduced).not.toBeNull();
        expect(reduced![1]).toMatch(/\.vg-loader-trace[\s\S]*animation:\s*none/);
    });

    it("no route has a loading.tsx: it would hide every page's content from visitors without JavaScript", () => {
        const found: string[] = [];
        const walk = (dir: string) => {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                const path = join(dir, entry.name);
                if (entry.isDirectory()) walk(path);
                else if (/^loading\.(tsx|ts|jsx|js)$/.test(entry.name)) found.push(path);
            }
        };
        walk(join(__dirname, "../app"));
        expect(found).toEqual([]);
    });
});
