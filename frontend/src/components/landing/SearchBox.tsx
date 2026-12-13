"use client";

import { useId, useRef, useState } from "react";
import { Placeholder } from "@/components/Placeholder";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { PLACEHOLDERS } from "@/lib/placeholders";

// The landing's one search box (FE-37 amended 15 Nov 2026; LAND-01 to LAND-04; v2 design review, 12 Dec 2026, "Search and link states").
// A postcode never reaches a request: the form has no action or method, and a complete postcode goes to Check an area in the address
// fragment, which the browser does not send. The links under the box and the England line are the hero's (HeroLinks, Hero).
// Three honest states: a complete postcode goes on; an empty field is explained next to the field and focus returns to it; any other
// text stays in the field and the box says town and city search is in development (the draft line below it is the launch guard's).
const EMPTY_MESSAGE = "Enter a postcode, town or city.";
const TOWN_MESSAGE = "Town and city search is in development.";

type Problem = "empty" | "place" | null;

export function SearchBox() {
    const [text, setText] = useState("");
    const [problem, setProblem] = useState<Problem>(null);
    const input = useRef<HTMLInputElement>(null);
    const messageId = useId();

    function search(event: React.FormEvent) {
        event.preventDefault();
        if (text.trim() === "") {
            setProblem("empty");
            input.current?.focus();
        } else if (isCompletePostcode(text)) {
            // A plain page load on purpose: the fragment is never sent, and no router prefetch or client state can see the postcode.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.assign("/area#postcode=" + encodeURIComponent(normalisePostcode(text)));
        } else {
            setProblem("place");
        }
    }

    return (
        <div className="flex w-full max-w-[540px] flex-col gap-2">
            {/* WCAG 1.4.4 (resize text): the placeholder keeps the field's own size, so it grows with the user's text size. Where it
                cannot fit (320 px, Larger text) it ends in an ellipsis; the visible label is the real label (FE-37). */}
            <form role="search" onSubmit={search} className="flex w-full flex-col gap-2" noValidate>
                <label htmlFor="landing-search" className="text-base font-medium">
                    Postcode, town or city
                </label>
                <div className="land-search-bar" data-invalid={problem === null ? undefined : true}>
                    <input
                        ref={input}
                        id="landing-search"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="Enter a postcode or town"
                        value={text}
                        aria-describedby={problem === null ? undefined : messageId}
                        aria-invalid={problem === null ? undefined : true}
                        onChange={(event) => {
                            setText(event.target.value);
                            setProblem(null);
                        }}
                        className="land-search-input"
                    />
                    <button type="submit" className="land-search-button">
                        Search
                    </button>
                </div>
            </form>
            {/* The live region is always present, so a message put into it is announced. An empty search is an alert
                (role="alert" is assertive) and is read with the field; the town message is polite. */}
            <div aria-live="polite" className="flex flex-col gap-2">
                {problem === "empty" && (
                    <p id={messageId} role="alert" className="land-error">
                        {EMPTY_MESSAGE}
                    </p>
                )}
                {problem === "place" && (
                    <div id={messageId} className="flex flex-col gap-2">
                        <p className="land-error">{TOWN_MESSAGE}</p>
                        <Placeholder
                            text={PLACEHOLDERS.townSearchNotBuilt}
                            label="Placeholder · Town search"
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
