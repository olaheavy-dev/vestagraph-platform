"use client";

import { useState } from "react";
import { Placeholder } from "@/components/Placeholder";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { PLACEHOLDERS } from "@/lib/placeholders";

// The landing's one search box (FE-37 amended 15 Nov 2026; LAND-01 to LAND-04), styled from the board. A postcode never reaches a
// request: the form has no action or method, and a complete postcode goes to Check an area in the address fragment, which the browser
// does not send. The links under the box and the England line are the hero's (HeroLinks, Hero).
export function SearchBox() {
    const [text, setText] = useState("");
    const [notBuilt, setNotBuilt] = useState(false);

    function search(event: React.FormEvent) {
        event.preventDefault();
        if (isCompletePostcode(text)) {
            // A plain page load on purpose: the fragment is never sent, and no router prefetch or client state can see the postcode.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.assign("/area#postcode=" + encodeURIComponent(normalisePostcode(text)));
        } else {
            setNotBuilt(true);
        }
    }

    return (
        <div className="flex w-full max-w-[540px] flex-col gap-1">
            {/* The form is a size container: at the narrowest phone with larger text the box is narrower than its placeholder, so the
                placeholder's size follows the box (cqw) and never falls below what fits (V-P2a). */}
            <form role="search" onSubmit={search} className="@container flex w-full flex-col gap-1">
                <label htmlFor="landing-search" className="text-base font-medium">
                    Postcode, town or city
                </label>
                {/* The Search button wraps onto its own line below the input when the two do not fit side by side. The input's basis (15.5rem)
                is wider than its placeholder at any text size, so side by side it is never cut. */}
                <div className="flex flex-wrap gap-2">
                    <input
                        id="landing-search"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="Enter a postcode or town"
                        value={text}
                        onChange={(event) => {
                            setText(event.target.value);
                            setNotBuilt(false);
                        }}
                        className="field grow basis-[15.5rem] placeholder:text-[length:min(1rem,calc((100cqw-2rem-4px)/13.5))] placeholder:text-(--color-text-secondary)"
                    />
                    <button
                        type="submit"
                        className="btn-primary min-h-14 flex-none rounded-(--border-radius-lg)"
                    >
                        Search
                    </button>
                </div>
            </form>
            <div aria-live="polite">
                {notBuilt && (
                    <Placeholder
                        text={PLACEHOLDERS.townSearchNotBuilt}
                        label="Placeholder · Town search"
                    />
                )}
            </div>
        </div>
    );
}
