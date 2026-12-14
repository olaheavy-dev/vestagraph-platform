import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { COPIED_RESET_MS, ErrorMessage } from "./error-message";

describe("the error page", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shows the server's reference, never the error's message", () => {
        const error = Object.assign(new Error("password=hunter2"), { digest: "1234567" });
        render(<ErrorMessage error={error} retry={() => {}} />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
        expect(screen.getByText("1234567")).toBeInTheDocument();
        expect(document.body).not.toHaveTextContent("hunter2");
    });

    it("copes with a thrown value that isn't an Error", () => {
        render(<ErrorMessage error="just a string" retry={() => {}} />);
        expect(screen.queryByText(/Reference/)).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Copy reference/ })).not.toBeInTheDocument();
    });

    it("tries again when asked", () => {
        const retry = vi.fn();
        render(<ErrorMessage error={new Error("x")} retry={retry} />);
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(retry).toHaveBeenCalledOnce();
    });

    it("keeps the approved sentence, with the reference clause only when there is a reference", () => {
        const { unmount } = render(
            <ErrorMessage
                error={Object.assign(new Error("x"), { digest: "abc" })}
                retry={() => {}}
            />,
        );
        expect(
            screen.getByText(
                "This page couldn't be shown. Try again; if it keeps happening, tell us what you were doing and quote the reference below.",
            ),
        ).toBeInTheDocument();
        unmount();
        render(<ErrorMessage error={new Error("x")} retry={() => {}} />);
        expect(
            screen.getByText(
                "This page couldn't be shown. Try again; if it keeps happening, tell us what you were doing.",
            ),
        ).toBeInTheDocument();
    });

    it("has its own brand bar, skip link, pill, home link and decorative illustration (#608)", () => {
        render(<ErrorMessage error={new Error("x")} retry={() => {}} />);
        expect(screen.getByRole("banner")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Vestagraph home" })).toHaveAttribute("href", "/");
        expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
            "href",
            "#main",
        );
        expect(screen.getByRole("main")).toHaveAttribute("id", "main");
        expect(screen.getByText("Unexpected error")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute(
            "href",
            "/",
        );
        const img = document.querySelector('img[src="/images/error-blueprint.webp"]');
        expect(img).toHaveAttribute("alt", "");
    });

    it("copies the reference and says so (#608)", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
        render(
            <ErrorMessage
                error={Object.assign(new Error("secret"), { digest: "1234567" })}
                retry={() => {}}
            />,
        );
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Copy reference" }));
        });
        expect(writeText).toHaveBeenCalledWith("1234567");
        expect(screen.getByRole("button", { name: /Copied/ })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Reference copied");
    });

    it("goes back to 'Copy reference' after a moment, and announces a second copy again (#608)", async () => {
        vi.useFakeTimers();
        try {
            const writeText = vi.fn().mockResolvedValue(undefined);
            vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
            render(
                <ErrorMessage
                    error={Object.assign(new Error("x"), { digest: "1234567" })}
                    retry={() => {}}
                />,
            );
            await act(async () => {
                fireEvent.click(screen.getByRole("button", { name: "Copy reference" }));
            });
            expect(screen.getByRole("status")).toHaveTextContent("Reference copied");
            await act(async () => {
                vi.advanceTimersByTime(COPIED_RESET_MS);
            });
            expect(screen.getByRole("button", { name: "Copy reference" })).toBeInTheDocument();
            expect(screen.getByRole("status")).toBeEmptyDOMElement();
            await act(async () => {
                fireEvent.click(screen.getByRole("button", { name: "Copy reference" }));
            });
            expect(writeText).toHaveBeenCalledTimes(2);
            expect(screen.getByRole("status")).toHaveTextContent("Reference copied");
        } finally {
            vi.useRealTimers();
        }
    });

    it("says how to copy by hand when the clipboard refuses (#608)", async () => {
        const writeText = vi.fn().mockRejectedValue(new Error("denied"));
        vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
        render(
            <ErrorMessage
                error={Object.assign(new Error("secret"), { digest: "1234567" })}
                retry={() => {}}
            />,
        );
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Copy reference" }));
        });
        expect(screen.getByRole("status")).toHaveTextContent(
            "Copying didn’t work. Select the reference to copy it.",
        );
        expect(document.body).not.toHaveTextContent("secret");
    });

    it("stays self-contained, so global-error works when the root layout throws", () => {
        const source = readFileSync(join(__dirname, "error-message.tsx"), "utf8");
        const imports = [...source.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
        expect(
            imports.some((path) => /shell\/(SiteShell|SiteHeader|DisplayChoices)/.test(path!)),
        ).toBe(false);
        expect(imports).not.toContain("next/link");
        expect(imports).not.toContain("next/navigation");
        expect(source).not.toMatch(/\buseContext\b/);
    });
});
