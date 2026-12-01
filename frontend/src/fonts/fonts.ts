import localFont from "next/font/local";

// Served with the app from these files (SIL Open Font License, see OFL-*.txt and
// docs/assets/README.md): no request to Google or any other host. Each sets a CSS variable that
// tokens.css puts first in --font-family-display, --font-family-body and --font-family-mono.
// Bricolage Grotesque has an optical-size axis; browsers pick it per size (font-optical-sizing: auto).
export const bricolage = localFont({
    src: "./BricolageGrotesque-latin-opsz.woff2",
    weight: "200 800",
    variable: "--font-loaded-display",
    display: "swap",
});

export const geist = localFont({
    src: "./Geist-Variable.woff2",
    weight: "100 900",
    variable: "--font-loaded-body",
    display: "swap",
});

export const geistMono = localFont({
    src: "./GeistMono-Variable.woff2",
    weight: "100 900",
    variable: "--font-loaded-mono",
    display: "swap",
});
