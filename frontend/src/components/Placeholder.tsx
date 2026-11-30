// Draft text is never styled like finished text (SE-07): a dashed outline and the muted placeholder ink, no added words.
// `draft` marks the one line that is draft wording rather than an unwritten legal part (PRIV-11).
export function Placeholder({ text, draft = false }: { text: string; draft?: boolean }) {
    return (
        <p
            data-placeholder
            data-draft={draft ? "" : undefined}
            className="inline-block max-w-full rounded-md border border-dashed border-(--color-border-gap) px-3 py-2 [overflow-wrap:anywhere] text-(--color-text-tertiary)"
        >
            {text}
        </p>
    );
}
