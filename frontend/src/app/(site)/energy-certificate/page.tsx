import type { Metadata } from "next";
import { EnergyLookup } from "@/components/energy/EnergyLookup";
import { lookUp } from "./actions";
import "./energy-certificate.css";

// The title never carries the number (ENERGY-57): it is the same before, during and after a search.
// The site's Referrer-Policy is "same-origin" (FE-116, next.config.ts), so the form's POST carries this site's origin and Next.js accepts
// the Server Function, with or without JavaScript (ENERGY-58).
export const metadata: Metadata = { title: "Check an energy certificate" };

// Check an energy certificate (docs/specs/pilot/energy-certificate.feature), in the Certificate Lookup & Building Performance Dossier
// design (docs/reviews/2026-12-12-energy-certificate-review.md; founder decision FE-111; #595). The register is not connected yet, so a
// lookup answers from the sample certificates (ENERGY-13).
export default function Page() {
    return <EnergyLookup action={lookUp} />;
}
