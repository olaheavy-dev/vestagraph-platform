import { render, screen, within } from "@testing-library/react";
import { isCurrentPage, MainNavLinks } from "./MainNav";
import { MAIN_LINKS } from "./nav-links";

const path = vi.hoisted(() => ({ current: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

function links() {
    render(
        <nav aria-label="Main">
            <MainNavLinks className="x" />
        </nav>,
    );
    return within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
}

describe("MAIN_LINKS (FE-123)", () => {
    it("lists Check an area first, then How it works and About the data, and no City Explorer", () => {
        expect(MAIN_LINKS).toEqual([
            { href: "/area", label: "Check an area" },
            { href: "/how-it-works", label: "How it works" },
            { href: "/about-the-data", label: "About the data" },
        ]);
    });
});

describe("isCurrentPage", () => {
    it.each([
        ["/area", "/area", true],
        ["/area/", "/area", true],
        ["/area/nb1-4xy", "/area", false],
        ["/how-it-works/typo", "/how-it-works", false],
        ["/areas", "/area", false],
        ["/", "/area", false],
        ["/how-it-works", "/area", false],
        [null, "/area", false],
    ])("isCurrentPage(%s, %s) is %s", (pathname, href, expected) => {
        expect(isCurrentPage(pathname, href)).toBe(expected);
    });
});

describe("MainNavLinks", () => {
    afterEach(() => {
        path.current = "/";
    });

    it("marks no link on the landing", () => {
        path.current = "/";
        for (const link of links()) expect(link).not.toHaveAttribute("aria-current");
    });

    it.each([
        ["/area", "Check an area"],
        ["/how-it-works", "How it works"],
        ["/about-the-data", "About the data"],
    ])("on %s marks only %s with aria-current=page and the bold class", (pathname, label) => {
        path.current = pathname;
        const all = links();
        expect(all.map((a) => a.textContent)).toEqual([
            "Check an area",
            "How it works",
            "About the data",
        ]);
        const current = all.filter((a) => a.getAttribute("aria-current") === "page");
        expect(current.map((a) => a.textContent)).toEqual([label]);
        expect(current[0]).toHaveClass("aria-[current=page]:font-bold");
        // The current page's link is still a link to its page.
        expect(current[0]).toHaveAttribute("href", pathname);
    });

    it.each(["/privacy", "/use-in-chatgpt-or-claude", "/energy-certificate"])(
        "marks no link on %s, which is not in the Main nav",
        (pathname) => {
            path.current = pathname;
            for (const link of links()) expect(link).not.toHaveAttribute("aria-current");
        },
    );
});
