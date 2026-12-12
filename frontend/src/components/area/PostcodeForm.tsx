"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * The postcode field and its button (AREA-04). The text is handed to `onSubmit` as typed; the page decides whether it is complete.
 * When `invalid` turns on, the format message shows under the field, tied to it with `aria-describedby`, and focus moves into
 * the field. The form has no action or method, so a postcode never reaches a request.
 */
export function PostcodeForm({
    initial,
    onSubmit,
    invalid,
    refused = false,
    example,
}: {
    initial: string;
    onSubmit(text: string): void;
    invalid: boolean;
    /** The API refused the text, so a search was made: the line about nothing being searched would be wrong (AREA-04's message alone). */
    refused?: boolean;
    /** A complete postcode shown in the message ("like NB1 4XY"), read from the sample data by the page. */
    example: string;
}) {
    const [text, setText] = useState(initial);
    const field = useRef<HTMLInputElement>(null);
    const messageId = useId();
    useEffect(() => {
        if (invalid) field.current?.focus();
    }, [invalid]);

    return (
        <form
            role="search"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit(text);
            }}
            className="flex w-full flex-col gap-1"
        >
            <label htmlFor="area-postcode" className="text-base font-medium">
                Postcode
            </label>
            <div className="flex flex-wrap gap-2">
                <input
                    ref={field}
                    id="area-postcode"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    aria-invalid={invalid ? "true" : undefined}
                    aria-describedby={invalid ? messageId : undefined}
                    className="field grow basis-[12rem]"
                />
                <button type="submit" className="btn-primary min-h-14 flex-none">
                    Check
                </button>
            </div>
            {invalid ? (
                <div id={messageId} className="flex flex-col text-base">
                    <p className="font-medium">Enter a full postcode, like {example}.</p>
                    {refused ? null : (
                        <p className="text-secondary">
                            Nothing is searched until the postcode is complete.
                        </p>
                    )}
                </div>
            ) : null}
        </form>
    );
}
