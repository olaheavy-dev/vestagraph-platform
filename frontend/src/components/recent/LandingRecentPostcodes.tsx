"use client";

import { RecentPostcodes } from "./RecentPostcodes";
import { useRecentPostcodes } from "./useRecentPostcodes";

/** The landing's Recent postcodes panel, under the "England only for now" line (LAND-22). */
export function LandingRecentPostcodes() {
    return <RecentPostcodes recent={useRecentPostcodes()} />;
}
