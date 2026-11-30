"use client";

import { useEffect, useState } from "react";
import { applyTheme, readPreferences, type Preferences } from "@/lib/preferences";
import { SegmentedControl } from "./SegmentedControl";

const CHOICES = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
] as const;

/** Light, dark or the system's choice. Lasts for this page view only (FE-23, PRIV-06). */
export function ThemeControl() {
    const [theme, setTheme] = useState<Preferences["theme"]>(() => readPreferences().theme);
    useEffect(() => applyTheme(document.documentElement, theme), [theme]);
    return <SegmentedControl label="Theme" choices={CHOICES} value={theme} onChange={setTheme} />;
}
