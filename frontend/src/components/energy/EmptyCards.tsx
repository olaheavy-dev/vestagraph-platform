// The empty page's three Quiet Linen cards (ENERGY-02; approved review, after-empty-desktop.webp). They name what a lookup shows and
// show no rating, cost, address or postcode.
const CARDS = [
    {
        title: "What a lookup shows",
        body: "The certificate’s current and potential rating, its own running-cost estimates, each part of the home, and the certificate’s list of suggested improvements.",
    },
    {
        title: "How old it is",
        body: "Shows the inspection date and, for a current certificate, the date it is valid until (10 years from registration). Older, replaced, or cancelled certificates are marked plainly.",
    },
    {
        title: "Nothing stored",
        body: "We send the number to the government’s energy certificate register to look it up; it doesn’t go anywhere else. No address or postcode is shown or kept.",
    },
] as const;

export function EmptyCards() {
    return (
        <ul className="epc-orient" data-epc-result="empty">
            {CARDS.map(({ title, body }) => (
                <li key={title} className="epc-orient-card">
                    <h2 className="epc-h3">{title}</h2>
                    <p>{body}</p>
                </li>
            ))}
        </ul>
    );
}
