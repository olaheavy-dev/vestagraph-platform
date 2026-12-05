"use client";

import { useState, useSyncExternalStore } from "react";
import { fragmentFor, readFragment } from "@/lib/area/fragment";
import type { NotCovered, SampleSet, TopicRegistry } from "@/lib/area/types";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";
import { PostcodeForm } from "./PostcodeForm";
import { ResultHeader } from "./ResultHeader";
import { StateNotice } from "./StateNotice";
import { TopicSkeletons } from "./TopicSkeletons";
import { useAreaCheck, type CheckState } from "./useAreaCheck";
import { useOnline } from "./useOnline";

const NATION_NAMES: { [nation in NotCovered["nation"]]: string } = {
    wales: "Wales",
    scotland: "Scotland",
    "northern-ireland": "Northern Ireland",
};

function subscribe(onChange: () => void) {
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
}

function TryAgain({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="btn-quiet">
            Try again
        </button>
    );
}

/**
 * Check an area (part of #153). The fragment is read in the browser only, so the postcode never reaches our server's page request
 * (decisions 0014 and 0046). A sample postcode is answered from the bundled copies with no request; any other postcode is checked
 * with the API. One state is shown at a time. B1 draws the found result as its header and the topic names; B2 replaces that with the
 * result layout.
 */
export function AreaCheck({
    registry,
    samples,
    onFound,
}: {
    registry: TopicRegistry;
    samples: SampleSet;
    /** Called with the postcode for each found answer (Recent postcodes, ticket C1). */
    onFound?: (postcode: string) => void;
}) {
    const hash = useSyncExternalStore(
        subscribe,
        () => window.location.hash,
        () => "",
    );
    const fragment = readFragment(hash);
    const { state, retry } = useAreaCheck(fragment, samples, onFound);
    const online = useOnline();
    // The message belongs to the fragment it was typed on: a new fragment clears it.
    const [typedInvalidAt, setTypedInvalidAt] = useState<string | null>(null);
    const typedInvalid = typedInvalidAt === hash;

    function submit(text: string) {
        if (isCompletePostcode(text)) {
            setTypedInvalidAt(null);
            window.location.hash = fragmentFor({ postcode: normalisePostcode(text) });
        } else {
            setTypedInvalidAt(hash);
        }
    }

    const typed = fragment.kind === "postcode" ? fragment.value : "";
    // A new fragment starts the form afresh (its text and any typed message).
    const form = (
        <PostcodeForm
            key={hash}
            initial={typed}
            onSubmit={submit}
            invalid={typedInvalid || state.kind === "invalid"}
            example={samples.default}
        />
    );

    return (
        <div className="flex flex-col gap-5">
            <div aria-live="polite" className="contents">
                {renderState(state, { registry, online, retry, form })}
            </div>
        </div>
    );
}

function renderState(
    state: CheckState,
    parts: {
        registry: TopicRegistry;
        online: boolean;
        retry: () => void;
        form: React.ReactNode;
    },
) {
    const { registry, online, retry, form } = parts;
    switch (state.kind) {
        case "idle":
        case "invalid":
            return form;
        case "loading":
            return (
                <>
                    <p className="type-lead">Checking {state.postcode}…</p>
                    <TopicSkeletons registry={registry} />
                </>
            );
        case "notFound":
            return (
                <>
                    <StateNotice
                        title="We couldn't find that postcode"
                        cause={`${state.postcode} is not in the data we check.`}
                        reassurance="No topic is shown for it. Check the postcode and try again."
                    />
                    {form}
                </>
            );
        case "notCovered":
            return (
                <>
                    <StateNotice
                        title="Not yet covered"
                        cause={`${state.postcode} is in ${NATION_NAMES[state.nation]}. Vestagraph covers England only for now.`}
                    />
                    {form}
                </>
            );
        case "closed":
            return (
                <>
                    <StateNotice
                        title="Checking a new postcode is not available yet"
                        cause="This check is not open yet."
                        action={
                            <a
                                href="#sample"
                                className="text-link inline-flex min-h-11 items-center font-medium"
                            >
                                Try a sample
                            </a>
                        }
                    />
                    {form}
                </>
            );
        case "couldNotLoad":
            return (
                <>
                    {online ? (
                        <StateNotice
                            title="Couldn't load this"
                            cause={`We could not check ${state.postcode} just now.`}
                            reassurance="This is not a result: nothing is known about the area yet."
                            action={<TryAgain onClick={retry} />}
                        />
                    ) : (
                        <StateNotice
                            title="You're offline"
                            cause="Your connection is down."
                            reassurance="Try again when it is back."
                            action={<TryAgain onClick={retry} />}
                        />
                    )}
                    {form}
                </>
            );
        case "found":
            return (
                <>
                    {online ? null : (
                        <StateNotice
                            title="You're offline"
                            cause="Your connection is down."
                            reassurance="The result below stays as it is. Try again when your connection is back."
                            action={<TryAgain onClick={retry} />}
                        />
                    )}
                    <ResultHeader
                        postcode={state.postcode}
                        placeName={state.placeName}
                        sample={state.sample}
                    />
                    <ul role="list" className="m-0 flex list-none flex-col gap-2 p-0">
                        {registry.topics.map((topic) => (
                            <li key={topic.key} className="type-body">
                                {topic.name}
                            </li>
                        ))}
                    </ul>
                </>
            );
    }
}
