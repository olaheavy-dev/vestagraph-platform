"use client";

import { useEffect, useRef, useState } from "react";
import { checkPostcode, type CheckOutcome } from "@/lib/area/check";
import type { Fragment } from "@/lib/area/fragment";
import type { Found, NotCovered, SampleSet } from "@/lib/area/types";
import { isCompletePostcode, normalisePostcode } from "@/lib/postcode";

export type CheckState =
    | { kind: "idle" }
    // `refused` is set when the API refused the text (a search was made); a typed incomplete postcode searches nothing.
    | { kind: "invalid"; text: string; refused?: true }
    | { kind: "loading"; postcode: string }
    | {
          kind: "closed" | "couldNotLoad" | "notFound" | "noLocation" | "lookupUnavailable";
          postcode: string;
      }
    | { kind: "retired"; postcode: string; retiredOn: string }
    | {
          kind: "notCovered";
          postcode: string;
          nation: NotCovered["nation"];
          place: NotCovered["place"];
      }
    | { kind: "found"; postcode: string; answer: Found; sample: boolean; placeName: string | null };

type Settled = { postcode: string; round: number; state: CheckState };

function stateOf(postcode: string, outcome: CheckOutcome): CheckState {
    if (outcome.kind === "closed") return { kind: "closed", postcode };
    if (outcome.kind === "couldNotLoad") return { kind: "couldNotLoad", postcode };
    if (outcome.kind === "lookupUnavailable") return { kind: "lookupUnavailable", postcode };
    // The API said the text is not a postcode: the form's own message, as for an incomplete one (AREA-04).
    if (outcome.kind === "invalid") return { kind: "invalid", text: postcode, refused: true };
    const { answer, sample, placeName } = outcome;
    if (answer.state === "found") return { kind: "found", postcode, answer, sample, placeName };
    if (answer.state === "notCovered")
        return { kind: "notCovered", postcode, nation: answer.nation, place: answer.place };
    if (answer.state === "retired") {
        return { kind: "retired", postcode, retiredOn: answer.retiredOn };
    }
    if (answer.state === "noLocation") return { kind: "noLocation", postcode };
    return { kind: "notFound", postcode };
}

/**
 * Checks the postcode in the fragment and gives the one state of the page (AREA-04 to AREA-08, AREA-19, AREA-28, AREA-54 to AREA-57). Only the postcode starts a
 * check: a change of the topic part alone keeps the result, a new postcode aborts the old request and ignores its late answer, and
 * `retry()` checks again. A retry that cannot load keeps a result already shown (AREA-30). `onFound` is called with the postcode
 * for each found answer, never for any other outcome (C1's hook). It may fire more than once for the same postcode (a retry, or Back to
 * a result already seen): consumers de-duplicate, as Recent postcodes does.
 */
export function useAreaCheck(
    fragment: Fragment,
    samples: SampleSet,
    onFound?: (postcode: string) => void,
): { state: CheckState; retry(): void } {
    const [round, setRound] = useState(0);
    const [settled, setSettled] = useState<Settled | null>(null);
    const onFoundRef = useRef(onFound);
    useEffect(() => {
        onFoundRef.current = onFound;
    });

    const text =
        fragment.kind === "sample"
            ? samples.default
            : fragment.kind === "postcode"
              ? fragment.value
              : null;
    const complete = text !== null && isCompletePostcode(text);
    const postcode = text !== null && complete ? normalisePostcode(text) : null;

    useEffect(() => {
        if (postcode === null) return;
        const controller = new AbortController();
        checkPostcode(postcode, { samples, signal: controller.signal }).then(
            (outcome) => {
                if (controller.signal.aborted) return;
                const next = stateOf(postcode, outcome);
                setSettled((previous) =>
                    // A retry that cannot load (or whose lookup is down) keeps the result already shown for this postcode.
                    (next.kind === "couldNotLoad" || next.kind === "lookupUnavailable") &&
                    previous?.postcode === postcode &&
                    previous.state.kind === "found"
                        ? { ...previous, round }
                        : { postcode, round, state: next },
                );
                if (next.kind === "found") onFoundRef.current?.(postcode);
            },
            () => {
                // An aborted check is ignored; any other failure of the check itself reads as "Couldn't load this".
                if (controller.signal.aborted) return;
                setSettled((previous) =>
                    previous?.postcode === postcode && previous.state.kind === "found"
                        ? { ...previous, round }
                        : { postcode, round, state: { kind: "couldNotLoad", postcode } },
                );
            },
        );
        return () => controller.abort();
    }, [postcode, round, samples]);

    let state: CheckState;
    if (text === null) state = { kind: "idle" };
    else if (postcode === null) state = { kind: "invalid", text };
    else if (settled?.postcode === postcode && settled.round === round) state = settled.state;
    else if (settled?.postcode === postcode && settled.state.kind === "found")
        state = settled.state; // checking again: the result stays on the page
    else state = { kind: "loading", postcode };

    return { state, retry: () => setRound((value) => value + 1) };
}
