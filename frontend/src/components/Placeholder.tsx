// A part still to be written, drawn as the boards draw it (PR-2): a dashed slate box with diagonal hatching, the label inside it
// (Geist Mono, capitals by CSS only, so the text stays as written) and the exact SE-07 text under the label. Draft text is
// never styled like finished text (SE-07). `draft` marks the one line that is draft wording rather than an unwritten legal part
// (PRIV-11): its label reads "Draft" instead of "Placeholder · <what it covers>". The box look is `.placeholder-box` in globals.css.
// `data-placeholder` stays on the text element itself, so the launch guard and the tests read the text exactly.
export function Placeholder({
    text,
    label = "Placeholder",
    draft = false,
}: {
    text: string;
    label?: string;
    draft?: boolean;
}) {
    return (
        <div data-placeholder-box className="placeholder-box">
            <span data-placeholder-label className="font-mono placeholder-label">
                {label}
            </span>
            <span
                data-placeholder
                data-draft={draft ? "" : undefined}
                className="font-mono placeholder-text"
            >
                {text}
            </span>
        </div>
    );
}
