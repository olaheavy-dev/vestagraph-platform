import type { IconName } from "@/components/art/Icon";

/** The icon tile of each topic's row (the boards draw one per topic): decoration from the existing set, it makes no claim. */
export const TOPIC_ICONS: { [topicKey: string]: IconName } = {
    "getting-around": "bus",
    "everyday-places": "shop",
    "places-of-worship": "worship",
    schools: "school",
    "family-view": "park",
    "planning-nearby": "source-planning",
    flood: "source-flood",
    crime: "source-crime",
    "sold-nearby": "source-prices",
    broadband: "source-broadband",
    "air-quality": "park",
    radon: "source-map",
    "council-tax-by-band": "source-affordability",
    "housing-affordability": "source-affordability",
    deprivation: "source-deprivation",
    "transport-connectivity": "source-connectivity",
    "green-space": "park",
};
