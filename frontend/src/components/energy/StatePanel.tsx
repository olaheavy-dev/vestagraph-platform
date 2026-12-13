import { OutboundLink } from "@/components/area/OutboundLink";
import { GOV_UK_SEARCH } from "@/lib/energy/view";

// The one calm panel for a lookup that shows no certificate (ENERGY-29, ENERGY-31 to ENERGY-34): the approved sentence and the GOV.UK
// link, and no rating, cost, fact or print button. "Not known right now" never reads as zero or a clean result (rule 7). "samples-only"
// is the honest line for a number that is not a sample while the register is not connected (FE-114, ENERGY-61; new wording for the
// founder's copy review). The panel's first line takes the focus when it appears (ENERGY-50).
export type PanelKind =
    "not-domestic" | "not-yet-covered" | "not-found" | "unavailable" | "samples-only";

const TEXT: Record<PanelKind, { heading?: string; body: string }> = {
    "not-domestic": { body: "This page covers home energy certificates only." },
    "not-yet-covered": { body: "Wales is not yet covered." },
    "not-found": {
        body: "We couldn’t find a certificate with that number. Check the number, or find it on GOV.UK.",
    },
    unavailable: {
        heading: "Not known right now",
        body: "The energy certificate register isn’t answering. Try again in a few minutes, or look on GOV.UK.",
    },
    "samples-only": {
        body: "Only the sample certificates can be shown while the register is not connected. Look for this number on GOV.UK.",
    },
};

export function StatePanel({ kind }: { kind: PanelKind }) {
    const { heading, body } = TEXT[kind];
    return (
        <div className="epc-panel" role="status" data-epc-result={kind}>
            {heading === undefined ? null : (
                <h2 className="epc-h2" tabIndex={-1} data-epc-focus="">
                    {heading}
                </h2>
            )}
            <p
                className={heading === undefined ? "epc-panel-lead" : undefined}
                tabIndex={heading === undefined ? -1 : undefined}
                data-epc-focus={heading === undefined ? "" : undefined}
            >
                {body}
            </p>
            <OutboundLink href={GOV_UK_SEARCH} className="epc-link">
                Find an energy certificate (gov.uk) ↗
            </OutboundLink>
        </div>
    );
}
