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
            <form role="search" onSubmit={search} className="flex w-full flex-col gap-1">
                <label htmlFor="landing-search" className="text-base font-medium">
                    Postcode, town or city
                </label>
                <div className="flex gap-2">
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
                        className="field flex-1 placeholder:text-(--color-text-secondary)"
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
                {/* MERGE: label="Placeholder · Town search" (founder, 1 Dec 2026), once Placeholder has its `label` prop (inner-pages branch) */}
                {notBuilt && <Placeholder text={PLACEHOLDERS.townSearchNotBuilt} />}
            </div>
        </div>
    );
}
