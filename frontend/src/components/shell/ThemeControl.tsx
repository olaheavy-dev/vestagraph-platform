"use client";

import type { Preferences } from "@/lib/preferences";
import { SegmentedControl } from "./SegmentedControl";

const CHOICES = [
    { value: "device", label: "Device" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
] as const;

/** Device, Light or Dark (DISP-01). The panel holds the state, because the panel unmounts when closed. */
export function ThemeControl({
    value,
    onChange,
}: {
    value: Preferences["theme"];
    onChange: (value: Preferences["theme"]) => void;
}) {
    return <SegmentedControl label="Theme" choices={CHOICES} value={value} onChange={onChange} />;
}
