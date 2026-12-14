import type { Metadata } from "next";
import { PageProgress } from "@/components/PageProgress";
import { bricolage, geist, geistMono } from "@/fonts/fonts";
import "./globals.css";

export const metadata: Metadata = {
    // The landing page keeps "Vestagraph"; every other page sets its own title, shown as "Page · Vestagraph".
    title: { default: "Vestagraph", template: "%s · Vestagraph" },
};

// Theme and text size are not stored (FE-23, DISP-05), so there is no inline script: the system
// theme is applied by tokens.css before first paint, and a choice is set by the header's controls.
// PageProgress (the hairline while a link moves to another page, FE-121 (2)) adds nothing to the server HTML.
export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html lang="en" className={`${bricolage.variable} ${geist.variable} ${geistMono.variable}`}>
            <body className="bg-page text-ink antialiased">
                {children}
                <PageProgress />
            </body>
        </html>
    );
}
