"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { applyTextSize, applyTheme, readPreferences, type Preferences } from "@/lib/preferences";
import { sampleSchool } from "@/lib/sample-school";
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

const NOT_KNOWN = "Not known";

/**
 * The Theme and Text size groups with their hint, a live preview and the note, used by the Display panel and by the phone
 * Menu. Words are the founder's (W7-1, 30 Nov 2026). The preview figure is the sample school's distance, read from the data
 * (rule 2), and "Not known" if the data lacks it (rule 7); it is in rem, so it grows with the chosen text size.
 */
export function DisplayControls() {
    const choices = useOptionalDisplayChoices();
    if (choices === null) throw new Error("DisplayControls needs a DisplayChoicesProvider");
    return (
        <>
            <div className="flex min-w-0 flex-col gap-2">
                <span className="text-base font-semibold">Theme</span>
                <ThemeControl value={choices.theme} onChange={choices.setTheme} />
            </div>
            <p className="text-secondary m-0 text-xs">
                Device follows your phone or computer’s setting.
            </p>
            <div className="flex min-w-0 flex-col gap-2">
                <span className="text-base font-semibold">Text size</span>
                <TextSizeControl value={choices.size} onChange={choices.setSize} />
            </div>
            <p className="text-secondary m-0 text-sm">
                Preview: <span className="text-xl">{sampleSchool().distance ?? NOT_KNOWN}</span>
            </p>
            <p className="text-secondary m-0 text-xs leading-normal">
                For now these choices last only while this page is open. Remembering them needs a
                privacy check first.
            </p>
        </>
    );
}
