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
            className="flex w-full max-w-full min-w-0 flex-wrap gap-0.5 rounded-xl border border-(--color-border-primary) bg-(--color-bg-primary) p-[3px]"
        >
            {choices.map(({ value: id, label: text }) => (
                <ToggleButton
                    key={id}
                    id={id}
                    className="text-ink-muted data-[hovered]:bg-well data-[selected]:text-action inline-flex min-h-11 min-w-11 flex-auto cursor-pointer items-center justify-center rounded-[9px] border border-transparent px-2 text-center text-sm font-medium outline-offset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-border-focus) data-[selected]:border-(--color-accent-primary) data-[selected]:bg-(--color-bg-secondary) data-[selected]:font-semibold data-[selected]:shadow-(--shadow-sm)"
                >
                    {text}
                </ToggleButton>
            ))}
        </ToggleButtonGroup>
    );
}
