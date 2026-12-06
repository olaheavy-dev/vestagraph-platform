import { FIXED_LINKS } from "@/lib/area/fixed-links";
import { OutboundLink } from "./OutboundLink";

/**
 * The links that carry the postcode to another site (AREA-18, FE-11): each names its site and says that site will see the postcode.
 * Nothing is sent until the visitor clicks, and no Referer goes with it. There is no satellite link: Google's documented URLs need
 * coordinates a postcode result does not hold (design, agent's call 9).
 */
export function OutboundLinks({ postcode }: { postcode: string }) {
    return (
        <p className="m-0 flex flex-wrap items-center gap-x-4">
            <OutboundLink
                href={FIXED_LINKS.googleMaps(postcode)}
                describedBy="google-sees-postcode"
            >
                Open in Google Maps ↗
            </OutboundLink>
            <span id="google-sees-postcode" className="text-secondary text-sm">
                Google will see this postcode
            </span>
        </p>
    );
}
