"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { applyTextSize, applyTheme, readPreferences, type Preferences } from "@/lib/preferences";
import { TextSizeControl } from "./TextSizeControl";
import { ThemeControl } from "./ThemeControl";

type Choices = {
    theme: Preferences["theme"];
    size: Preferences["textSize"];
    setTheme: (value: Preferences["theme"]) => void;
    setSize: (value: Preferences["textSize"]) => void;
};

const DisplayChoicesContext = createContext<Choices | null>(null);

/**
 * Holds the page view's Display choices and puts them on <html> (nothing is stored, DISP-05). The header's Display panel and
 * the phone Menu both show them, so the state lives here, above both, and the two never disagree.
 */
export function DisplayChoicesProvider({ children }: { children: ReactNode }) {
    const [theme, setTheme] = useState<Preferences["theme"]>(() => readPreferences().theme);
    const [size, setSize] = useState<Preferences["textSize"]>(() => readPreferences().textSize);
    useEffect(() => applyTheme(document.documentElement, theme), [theme]);
    useEffect(() => applyTextSize(document.documentElement, size), [size]);
    return (
        <DisplayChoicesContext.Provider value={{ theme, size, setTheme, setSize }}>
            {children}
        </DisplayChoicesContext.Provider>
    );
}

/** The provider's choices, or null when there is no provider above (a panel used on its own then holds its own). */
export function useOptionalDisplayChoices(): Choices | null {
    return useContext(DisplayChoicesContext);
}

/** The Theme and Text size groups, used by the Display panel and by the phone Menu. */
export function DisplayControls() {
    const choices = useOptionalDisplayChoices();
    if (choices === null) throw new Error("DisplayControls needs a DisplayChoicesProvider");
    return (
        <>
            <div className="flex min-w-0 flex-col gap-2">
                <span className="text-sm font-medium">Theme</span>
                <ThemeControl value={choices.theme} onChange={choices.setTheme} />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <span className="text-sm font-medium">Text size</span>
                <TextSizeControl value={choices.size} onChange={choices.setSize} />
            </div>
        </>
    );
}
