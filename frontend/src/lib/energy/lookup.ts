import "server-only";

// The energy certificate lookup, on the server only (the browser sends the number in a POST body, ENERGY-39). The register is not
// connected yet: the adapter (ENERGY-53 to ENERGY-55, ENERGY-59) is a later task. Until then the answer is the sample data
// (ENERGY-13), quoted from energy-certificate-result.json, and any other number is "samples-only" (FE-114): only the samples can be
// shown, never "not found" or "isn't answering", because the register was not asked.
// Nothing here logs, caches or stores the number (ENERGY-40, ENERGY-41).
import resultJson from "@/lib/generated/energy-certificate-result.json";
import type { GeneratedEnergyCertificateResult } from "@/lib/fixtures/types/generated-energy-certificate-result";
import type { ShownCertificate } from "./view";

export type LookupResult =
    | { kind: "shown"; certificate: ShownCertificate; sample: true }
    | { kind: "not-domestic" }
    | { kind: "not-yet-covered" }
    | { kind: "not-found" }
    | { kind: "unavailable" }
    | { kind: "samples-only" };

const RESULT = resultJson as unknown as GeneratedEnergyCertificateResult;

/**
 * Numbers the browser tests' stand-in register answers (outside the samples, all obviously synthetic). It is on only when the server
 * runs with VESTAGRAPH_ENERGY_TEST_REGISTER=on (playwright.config.ts sets it); it is off in every real environment.
 * TODO(register adapter): when the adapter lands, add a test that nothing under deploy/ sets VESTAGRAPH_ENERGY_TEST_REGISTER.
 */
export const TEST_REGISTER_NUMBERS = {
    notFound: "0000-0000-0000-0000-0404",
    unavailable: "0000-0000-0000-0000-0503",
    overLimit: "0000-0000-0000-0000-0429",
} as const;

function testRegister(number: string): LookupResult | null {
    if (process.env.VESTAGRAPH_ENERGY_TEST_REGISTER !== "on") return null;
    if (number === TEST_REGISTER_NUMBERS.notFound) return { kind: "not-found" };
    if (number === TEST_REGISTER_NUMBERS.unavailable || number === TEST_REGISTER_NUMBERS.overLimit)
        return { kind: "unavailable" };
    return null;
}

/** The answer for a number already checked by normaliseNumber ("0000-0000-0000-0000-0001"). */
export async function lookupCertificate(number: string): Promise<LookupResult> {
    const fake = testRegister(number);
    if (fake !== null) return fake;
    const sample = RESULT.certificates.find((certificate) => certificate.number === number);
    if (sample === undefined) return { kind: "samples-only" };
    if (sample.outcome === "shown") return { kind: "shown", certificate: sample, sample: true };
    return { kind: sample.outcome };
}
