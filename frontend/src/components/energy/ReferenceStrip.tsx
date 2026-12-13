import { ArrowLink } from "@/components/layout/ArrowLink";

// The slim bottom strip that replaces the page's "How we got this" box (founder, 12 Dec 2026: "Remove it completely"): the approved
// ENERGY-60 line and the two pages that hold the detail.
export function ReferenceStrip() {
    return (
        <div className="epc-strip">
            <p>
                We send the number to the government’s energy certificate register to look it up; it
                doesn’t go anywhere else.
            </p>
            <div className="epc-strip-links">
                <ArrowLink href="/about-the-data" small>
                    About the data
                </ArrowLink>
                <ArrowLink href="/privacy" small>
                    Privacy notice
                </ArrowLink>
            </div>
        </div>
    );
}
