"use client";

import { Radio, RadioGroup } from "react-aria-components";
import type { ReactNode } from "react";

export type Choice<T extends string> = { value: T; label: ReactNode };

/**
 * One choice from a few, as React Aria's `RadioGroup` of `Radio`s ([docs](https://react-aria.adobe.com/RadioGroup)): a named radio group
 * to a screen reader, one Tab stop that lands on the chosen option, arrow keys that move to the next option and choose it, and
 * a focus ring drawn outside the option (an outline with an offset), so it never looks like the chosen option's accent border. Each
 * option is at least 44 px square (WCAG 2.5.8). The option's box is the `<label>` (`data-selected` marks the chosen one).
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
        <RadioGroup
            aria-label={label}
            orientation="horizontal"
            value={value}
            onChange={(next) => onChange(next as T)}
            className="flex w-full max-w-full min-w-0 flex-wrap gap-0.5 rounded-xl border border-(--color-border-primary) bg-(--color-bg-primary) p-[3px]"
        >
            {choices.map(({ value: id, label: text }) => (
                <Radio
                    key={id}
                    value={id}
                    className="text-ink-muted data-[hovered]:bg-well data-[selected]:text-action inline-flex min-h-11 min-w-11 flex-auto cursor-pointer items-center justify-center rounded-[9px] border border-transparent px-2 text-center text-sm font-medium outline-offset-2 data-[focus-visible]:outline-2 data-[focus-visible]:outline-(--color-border-focus) data-[selected]:border-(--color-accent-primary) data-[selected]:bg-(--color-bg-secondary) data-[selected]:font-semibold data-[selected]:shadow-(--shadow-sm)"
                >
                    {text}
                </Radio>
            ))}
        </RadioGroup>
    );
}
