import { applyPreferences, DEFAULT_PREFERENCES, readPreferences } from "./preferences";

describe("readPreferences", () => {
    it("returns the defaults: theme follows the system, text size is the default", () => {
        expect(readPreferences()).toEqual({ theme: "system", textSize: "default" });
    });

    it("never reads or writes browser storage or cookies (FE-23, DISP-05, PRIV-06)", () => {
        const get = vi.spyOn(Storage.prototype, "getItem");
        const set = vi.spyOn(Storage.prototype, "setItem");
        const cookie = vi.spyOn(document, "cookie", "set");
        readPreferences();
        applyPreferences(document.documentElement, { theme: "dark", textSize: "large" });
        expect(get).not.toHaveBeenCalled();
        expect(set).not.toHaveBeenCalled();
        expect(cookie).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it("returns a copy, so a caller cannot change the defaults", () => {
        const prefs = readPreferences();
        prefs.theme = "dark";
        expect(DEFAULT_PREFERENCES.theme).toBe("system");
    });
});

describe("applyPreferences", () => {
    afterEach(() => {
        document.documentElement.removeAttribute("data-theme");
        document.documentElement.removeAttribute("data-text-size");
    });

    it("sets data-theme and data-text-size for a chosen theme and size", () => {
        applyPreferences(document.documentElement, { theme: "light", textSize: "largest" });
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
        expect(document.documentElement).toHaveAttribute("data-text-size", "largest");
    });

    it("removes the attributes for the defaults, so the system preference applies", () => {
        applyPreferences(document.documentElement, { theme: "dark", textSize: "large" });
        applyPreferences(document.documentElement, DEFAULT_PREFERENCES);
        expect(document.documentElement).not.toHaveAttribute("data-theme");
        expect(document.documentElement).not.toHaveAttribute("data-text-size");
    });
});
