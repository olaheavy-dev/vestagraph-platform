"use server";

// The lookup, as a Server Function: the browser posts the form to /energy-certificate (`method="post"`, also without JavaScript,
// ENERGY-58), so the number travels only in a POST body and never in an address (ENERGY-39). Nothing here logs the number (ENERGY-40).
import { lookupCertificate } from "@/lib/energy/lookup";
import { normaliseNumber } from "@/lib/energy/number";
import type { LookupState } from "@/lib/energy/state";

export async function lookUp(_previous: LookupState, form: FormData): Promise<LookupState> {
    const raw = form.get("number");
    const typed = typeof raw === "string" ? raw.slice(0, 64) : "";
    const number = normaliseNumber(typed);
    if (number === null) return { kind: "format-error", typed };
    return { ...(await lookupCertificate(number)), typed };
}
