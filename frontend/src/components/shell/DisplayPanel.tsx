"use client";

import { Button, Dialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import {
    DisplayChoicesProvider,
    DisplayControls,
    useOptionalDisplayChoices,
} from "./DisplayChoices";

/** The half-filled circle of the board's Display button (18 px, stroke 1.75). */
export function DisplayIcon() {
    return (
        <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
        >
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4v16" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
        </svg>
    );
}

/**
 * The "Display" button and its panel (DISP-01), built with React Aria's `DialogTrigger`, `Popover` and `Dialog`: the button
 * opens a small panel with the Theme and Text size groups; Escape or a click outside closes it and focus returns to the
 * button (DISP-06). Nothing is stored (DISP-05). The button reads "Display" and is named "Display: theme and text size"
 * (founder, 30 Nov 2026). Inside the header, the choices come from the shared provider; on its own the panel makes one.
 */
export function DisplayPanel() {
    return useOptionalDisplayChoices() === null ? (
        <DisplayChoicesProvider>
            <Panel />
        </DisplayChoicesProvider>
    ) : (
        <Panel />
    );
}

function Panel() {
    return (
        <DialogTrigger>
            <Button
                aria-label="Display: theme and text size"
                className="btn-quiet min-h-11 min-w-11 data-[pressed]:bg-(--color-bg-tertiary)"
            >
                <DisplayIcon />
                Display
            </Button>
            <Popover
                placement="bottom end"
                className="text-ink w-max max-w-[calc(100vw-1.5rem)] min-w-0 rounded-lg border border-(--color-border-primary) bg-(--color-bg-secondary) p-4 shadow-(--shadow-md)"
            >
                <Dialog aria-label="Display" className="flex flex-col gap-4 outline-none">
                    <Heading slot="title" className="sr-only">
                        Display
                    </Heading>
                    <DisplayControls />
                </Dialog>
            </Popover>
        </DialogTrigger>
    );
}
