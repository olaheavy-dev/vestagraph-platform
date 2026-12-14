/**
 * The links of the shared Main navigation (board H-3; on every page from md since #609, 14 Dec 2026). FE-123 (founder, 14 Dec
 * 2026: "Add 'Check an area'") puts "Check an area" first; "City Explorer" waits for its page (rule 1). The phone Menu's sheet
 * holds the same links, on every page. Not in a client file, so a server component can read it.
 */
export const MAIN_LINKS: readonly { href: string; label: string }[] = [
    { href: "/area", label: "Check an area" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/about-the-data", label: "About the data" },
];
