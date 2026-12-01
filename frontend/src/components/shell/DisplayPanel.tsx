"use client";

import { useEffect, useState } from "react";
import { Button, Dialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import { applyTextSize, applyTheme, readPreferences, type Preferences } from "@/lib/preferences";
import { TextSizeControl } from "./TextSizeControl";
import { ThemeControl } from "./ThemeControl";

/**
 * The "Display" button and its panel (DISP-01), built with React Aria's `DialogTrigger`, `Popover`
 * and `Dialog`: the button opens a small panel with the Theme and Text size groups; Escape or a
 * click outside closes it and focus returns to the button (DISP-06). Nothing is stored (DISP-05).
 * React Aria unmounts the panel when it closes, so this component holds the choices and puts them
 * on <html>; they last for this page view only.
 */
export function DisplayPanel() {
    const [theme, setTheme] = useState<Preferences["theme"]>(() => readPreferences().theme);
    const [size, setSize] = useState<Preferences["textSize"]>(() => readPreferences().textSize);
    useEffect(() => applyTheme(document.documentElement, theme), [theme]);
    useEffect(() => applyTextSize(document.documentElement, size), [size]);
    return (
        <DialogTrigger>
            <Button className="text-ink data-[hovered]:bg-well data-[pressed]:bg-well inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-(--color-border-strong) px-4 text-sm">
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
                    <div className="flex min-w-0 flex-col gap-2">
                        <span className="text-sm font-medium">Theme</span>
                        <ThemeControl value={theme} onChange={setTheme} />
                    </div>
                    <div className="flex min-w-0 flex-col gap-2">
                        <span className="text-sm font-medium">Text size</span>
                        <TextSizeControl value={size} onChange={setSize} />
                    </div>
                </Dialog>
            </Popover>
        </DialogTrigger>
    );
}
