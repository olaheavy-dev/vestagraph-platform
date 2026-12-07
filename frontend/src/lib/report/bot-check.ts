import { pbkdf2, solveChallenge } from "altcha/lib";
import type { Challenge, Solution } from "altcha/lib";

import { api } from "@/lib/api/browser";

/** The bytes the server's `Payload.from_base64` reads: the signed challenge and the solution, as base64 JSON. */
export function encodePayload(
    challenge: Challenge,
    solution: Pick<Solution, "counter" | "derivedKey">,
): string {
    const json = JSON.stringify({
        challenge: { parameters: challenge.parameters, signature: challenge.signature },
        solution: { counter: solution.counter, derivedKey: solution.derivedKey },
    });
    // The text is ASCII (hex, digits), so btoa is safe.
    return btoa(json);
}

async function fetchChallenge(): Promise<Challenge> {
    const { data } = await api.GET("/api/report-problem/challenge");
    if (!data) throw new Error("no challenge");
    return data as Challenge;
}

/**
 * Solves the ALTCHA proof of work with no widget on the page: ask for a challenge, then find the counter whose PBKDF2 key starts with
 * the signed prefix. `altcha/lib` (ALTCHA 3.x, https://altcha.org/docs/v2/) does the search; `pbkdf2.deriveKey` uses the browser's
 * Web Crypto, so no WebAssembly is loaded. The work runs on the page's own thread in small steps that yield to it.
 */
export async function solveBotCheck(
    signal: AbortSignal,
    getChallenge: () => Promise<Challenge> = fetchChallenge,
): Promise<string> {
    const challenge = await getChallenge();
    const controller = new AbortController();
    signal.addEventListener("abort", () => controller.abort(), { once: true });
    if (signal.aborted) controller.abort();
    const solution = await solveChallenge({ challenge, deriveKey: pbkdf2.deriveKey, controller });
    if (!solution) throw new Error("not solved");
    return encodePayload(challenge, solution);
}
