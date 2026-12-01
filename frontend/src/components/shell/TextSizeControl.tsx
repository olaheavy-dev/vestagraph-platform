"use client";

import type { Preferences } from "@/lib/preferences";
import { SegmentedControl } from "./SegmentedControl";

const CHOICES = [
    { value: "standard", label: "Standard" },
    { value: "large", label: "Large" },
    { value: "larger", label: "Larger" },
] as const;

/** Page text at 100%, 118.75% or 137.5% (set in globals.css). The panel holds the state. */
export function TextSizeControl({
    value,
    onChange,
}: {
    value: Preferences["textSize"];
    onChange: (value: Preferences["textSize"]) => void;
}) {
    return (
        <SegmentedControl label="Text size" choices={CHOICES} value={value} onChange={onChange} />
    );
}
