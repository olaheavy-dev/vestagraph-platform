import type { Metadata } from "next";
import { EnergyLookup } from "@/components/energy/EnergyLookup";
import { lookUp } from "./actions";
import "./energy-certificate.css";

// The title never carries the number (ENERGY-57): it is the same before, during and after a search.
// Referrer "same-origin" on this page only: the site-wide "no-referrer" makes Chromium send `Origin: null` with a form posted without
// JavaScript, and Next.js then refuses the Server Function as a cross-site request (ENERGY-58). Same-origin requests carry only the
// path "/energy-certificate" (never the number, which is never in an address); other sites still get no Referer.
export const metadata: Metadata = { title: "Check an energy certificate", referrer: "same-origin" };

// Check an energy certificate (docs/specs/pilot/energy-certificate.feature), in the Certificate Lookup & Building Performance Dossier
// design (docs/reviews/2026-12-12-energy-certificate-review.md; founder decision FE-111; #595). The register is not connected yet, so a
// lookup answers from the sample certificates (ENERGY-13).
export default function Page() {
    return <EnergyLookup action={lookUp} />;
}
