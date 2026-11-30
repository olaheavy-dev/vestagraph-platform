"use client";

import { useEffect, useState } from "react";
import { applyTextSize, readPreferences, type Preferences } from "@/lib/preferences";
import { SegmentedControl } from "./SegmentedControl";

// Three letter A's at three sizes; the accessible names say what each one does.
const CHOICES = [
    { value: "default", label: <span className="text-sm">A</span>, name: "Default text size" },
    { value: "large", label: <span className="text-base">A</span>, name: "Large text size" },
    { value: "largest", label: <span className="text-xl">A</span>, name: "Largest text size" },
] as const;

/** Page text at 100%, 125% or 150% (set in globals.css). Lasts for this page view only. */
export function TextSizeControl() {
    const [size, setSize] = useState<Preferences["textSize"]>(() => readPreferences().textSize);
    useEffect(() => applyTextSize(document.documentElement, size), [size]);
    return <SegmentedControl label="Text size" choices={CHOICES} value={size} onChange={setSize} />;
}
