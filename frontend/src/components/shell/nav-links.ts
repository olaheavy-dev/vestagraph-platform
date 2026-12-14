/** The two links of the shared Main navigation (board H-3; on every page from md since #609, 14 Dec 2026); the landing's phone Menu holds the same two. Not in a client file, so a server component can read it. */
export const MAIN_LINKS: readonly { href: string; label: string }[] = [
    { href: "/how-it-works", label: "How it works" },
    { href: "/about-the-data", label: "About the data" },
];
