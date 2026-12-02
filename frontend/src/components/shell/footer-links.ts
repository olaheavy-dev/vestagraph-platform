/**
 * The footer's links, in the board's order (founder, 30 Nov 2026, "Use the board's (Recommended)"): How it works, About the
 * data, Privacy notice, Accessibility, Use in ChatGPT or Claude. The specs (HOWTO-31) already list "Use in ChatGPT or Claude"
 * last; the first slice's code had put it third, and this order fixes that. Register line FE-98. "Explore council areas" waits for City Explorer.
 */
export const FOOTER_LINKS: readonly { href: string; label: string }[] = [
    { href: "/how-it-works", label: "How it works" },
    { href: "/about-the-data", label: "About the data" },
    { href: "/privacy", label: "Privacy notice" },
    { href: "/accessibility", label: "Accessibility" },
    { href: "/use-in-chatgpt-or-claude", label: "Use in ChatGPT or Claude" },
];

/**
 * The small print on every page (founder, 30 Nov 2026, "Board order + early-dev line (Recommended)"). Left out on purpose: the
 * OpenStreetMap credit (no page shows OpenStreetMap data today, rule 1), the board's "Design frame" sentence (a note about the
 * canvas) and the AI-photo sentence (FE-94).
 */
export const FOOTER_NOTE = "Vestagraph is in early development. Covers England only for now.";
