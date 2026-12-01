"use client";

import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import type { ReactNode } from "react";

export type Choice<T extends string> = { value: T; label: ReactNode };

/**
 * One choice from a few, as a group of toggle buttons (React Aria's `ToggleButtonGroup`, one
 * selection, never empty): a named radio group to a screen reader, Tab into the group, arrow keys
 * between choices, Space or Enter to choose. Each button is at least 44 px square (WCAG 2.5.8).
 */
export function SegmentedControl<T extends string>({
    label,
    choices,
    value,
    onChange,
}: {
    label: string;
    choices: readonly Choice<T>[];
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <ToggleButtonGroup
            aria-label={label}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[value]}
            onSelectionChange={(keys) => {
                const [next] = [...keys];
                if (next !== undefined) onChange(String(next) as T);
            }}
            className="flex w-full max-w-full min-w-0 flex-wrap gap-1"
        >
            {choices.map(({ value: id, label: text }) => (
                <ToggleButton
                    key={id}
                    id={id}
                    className="text-ink data-[hovered]:bg-well data-[selected]:bg-action data-[selected]:text-on-action inline-flex min-h-11 min-w-11 flex-auto cursor-pointer items-center justify-center rounded-md border border-(--color-border-strong) px-2 text-center text-sm outline-offset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-border-focus) data-[selected]:border-(--color-accent-primary)"
                >
                    {text}
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
}
