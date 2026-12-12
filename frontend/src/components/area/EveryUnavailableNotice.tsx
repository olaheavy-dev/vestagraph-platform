import Link from "next/link";
import { StateNotice } from "./StateNotice";

/**
 * Every source is unavailable (AREA-31, AREA-34; AreaStatesPilot, "All sources down"): one line above the rows, with About the data
 * as the one action. No "Try again": asking again cannot change our stored copies.
 */
export function EveryUnavailableNotice() {
    return (
        <StateNotice
            title="We can't reach our stored copies right now"
            cause="Every topic says “Not known right now” until our service recovers."
            reassurance="The topics stay listed so you can see what we would show; nothing is shown as clear."
            focusTarget={false}
            action={
                <Link
                    href="/about-the-data"
                    className="text-link inline-flex min-h-11 items-center font-medium"
                >
                    About the data
                </Link>
            }
        />
    );
}
