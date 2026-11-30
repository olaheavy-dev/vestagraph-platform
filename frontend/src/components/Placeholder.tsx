// Draft text is never styled like finished text (SE-07): a dashed outline and the muted placeholder ink, no added words.
export function Placeholder({ text }: { text: string }) {
    return (
        <p
            data-placeholder
            className="inline-block max-w-full rounded-md border border-dashed border-(--color-border-gap) px-3 py-2 text-(--color-text-tertiary) [overflow-wrap:anywhere]"
        >
            {text}
        </p>
    );
}
