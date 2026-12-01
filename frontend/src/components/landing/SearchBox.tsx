"use client";

import Link from "next/link";
import { useState } from "react";
import { Placeholder } from "@/components/Placeholder";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { PLACEHOLDERS } from "@/lib/placeholders";

// The landing's one search box (FE-37 amended 15 Nov 2026; LAND-01 to LAND-04). A postcode never reaches a request: the form has
// no action or method, and a complete postcode goes to Check an area in the address fragment, which the browser does not send.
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
        <div className="flex w-full max-w-xl flex-col items-start gap-3">
            <form onSubmit={search} className="flex w-full flex-col gap-2">
                <label htmlFor="landing-search" className="font-medium">
                    Postcode, town or city
                </label>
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
                        className="min-h-11 min-w-0 flex-1 basis-40 rounded-md border border-(--color-border-strong) bg-(--color-bg-primary) px-3 text-(--color-text-primary) placeholder:text-(--color-text-secondary)"
                    />
                    <button
                        type="submit"
                        className="min-h-11 rounded-md bg-(--color-accent-primary) px-5 font-medium text-(--color-on-accent-primary)"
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
            <p className="text-(--color-text-secondary)">
                England only for now
                <span className="hidden md:inline">
                    . Wales, Scotland and Northern Ireland aren{"’"}t covered yet.
                </span>
            </p>
            <Link href="/area#sample" className="min-h-11 py-2 underline">
                Try a sample
            </Link>
        </div>
    );
}
