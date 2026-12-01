/**
 * Theme and text size are per page view: stored nowhere, not in localStorage and not in a cookie
 * (register lines FE-23 and DISP-05; the Privacy notice, PRIV-06, names nothing stored for them).
 * The default theme is the system's `prefers-color-scheme`, which tokens.css applies in CSS alone,
 * so the first paint is right with no script. A choice sets `data-theme` or `data-text-size` on
 * <html> until the page is reloaded.
 */

export type Preferences = {
    theme: "device" | "light" | "dark";
    textSize: "standard" | "large" | "larger";
};

export const DEFAULT_PREFERENCES: Readonly<Preferences> = {
    theme: "device",
    textSize: "standard",
};

/** The preferences a page view starts with. Nothing is read from the device. */
export function readPreferences(): Preferences {
    return { ...DEFAULT_PREFERENCES };
}

/** Sets or clears `data-theme` on the root element ("device" clears it). */
export function applyTheme(root: HTMLElement, theme: Preferences["theme"]): void {
    setOrRemove(root, "data-theme", theme === "device" ? null : theme);
}

/** Sets or clears `data-text-size` on the root element ("standard" clears it). */
export function applyTextSize(root: HTMLElement, textSize: Preferences["textSize"]): void {
    setOrRemove(root, "data-text-size", textSize === "standard" ? null : textSize);
}

/** Puts both preferences on the root element; the defaults remove the attributes. */
export function applyPreferences(root: HTMLElement, preferences: Preferences): void {
    applyTheme(root, preferences.theme);
    applyTextSize(root, preferences.textSize);
}

function setOrRemove(root: HTMLElement, name: string, value: string | null) {
    if (value === null) root.removeAttribute(name);
    else root.setAttribute(name, value);
}
