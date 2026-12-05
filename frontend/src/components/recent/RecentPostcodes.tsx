import type { RecentPostcodesApi } from "./useRecentPostcodes";

// The Recent postcodes panel (RecentPostcodes board; LAND-22 to LAND-24, RECENT-02 to RECENT-10). Until the page is mounted `state`
// is null and nothing is drawn, so the server render and the first browser render match and the panel never jumps from "off" to
// a list. The wording below RECENT-02's consent text is proposed, for the end-of-batch copy review.
const CONSENT =
    "This keeps a short list of the postcodes you check, so you can open them again. It is a short browsing history. It stays in this browser and is never sent to us. Anyone using this device can see it. It is kept until you clear it, at most 12 months. Turning this off clears it.";

const ACTION = "btn-quiet";

export function RecentPostcodes({ recent }: { recent: RecentPostcodesApi }) {
    const { state, cleared } = recent;
    if (state === null) return null;
    return (
        <div
            role="region"
            aria-labelledby="recent-postcodes-title"
            className="surface-card flex max-w-[540px] flex-col gap-2 p-4"
        >
            <h2 id="recent-postcodes-title" className="m-0 text-base font-semibold">
                Remember postcodes on this device
            </h2>
            {state.kind === "off" && (
                <>
                    <p className="m-0 text-sm text-(--color-text-secondary)">
                        Nothing is kept while this is off.
                    </p>
                    <p className="m-0 text-sm text-(--color-text-secondary)">{CONSENT}</p>
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={ACTION} onClick={recent.turnOn}>
                            Turn on
                        </button>
                    </div>
                </>
            )}
            {state.kind === "unavailable" && (
                <>
                    <p className="m-0 text-sm text-(--color-text-secondary)">
                        This can’t be turned on here: your browser isn’t allowing Vestagraph to keep
                        anything on this device.
                    </p>
                    <p className="m-0 text-sm text-(--color-text-secondary)">
                        You can still check postcodes.
                    </p>
                </>
            )}
            {state.kind === "on" && (
                <>
                    {cleared ? (
                        <>
                            <p className="m-0 text-sm text-(--color-text-secondary)">
                                Cleared. The list of postcodes is deleted from this device.
                            </p>
                            <p className="m-0 text-sm text-(--color-text-secondary)">
                                Still on, with nothing kept.
                            </p>
                        </>
                    ) : (
                        <p className="m-0 text-sm text-(--color-text-secondary)">
                            On. Postcodes are kept until you clear them, at most 12 months, and only
                            on this device.
                        </p>
                    )}
                    {state.entries.length === 0 ? (
                        !cleared && (
                            <p className="m-0 text-sm text-(--color-text-secondary)">
                                Nothing is kept yet. Postcodes you check from now on are listed
                                here.
                            </p>
                        )
                    ) : (
                        <ul role="list" className="m-0 flex list-none flex-col gap-1 p-0">
                            {state.entries.map((entry) => (
                                <li key={entry.postcode}>
                                    <a
                                        className="arrow-link"
                                        href={`/area#postcode=${encodeURIComponent(entry.postcode)}`}
                                        aria-label={`Open the result for ${entry.postcode}`}
                                    >
                                        {entry.postcode}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="flex flex-wrap gap-2">
                        {state.entries.length > 0 && (
                            <button type="button" className={ACTION} onClick={recent.clear}>
                                Clear
                            </button>
                        )}
                        <button type="button" className={ACTION} onClick={recent.turnOff}>
                            Turn off
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
