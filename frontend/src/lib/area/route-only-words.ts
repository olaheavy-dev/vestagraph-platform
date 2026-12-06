// The words of the "Not yet covered here" rows and the two "Check this" rows inside topics. They come from the specifications
// (TOPIC-35 to TOPIC-38, TOPIC-41); the registry holds each topic's name and official link but not these sentences. None of them
// holds a figure, a status or a colour for the postcode (rules 4 and 7).

export const CHECK_THIS = "Check this: we haven't checked it";
export const CHECK_THIS_FOR_A_HOME = "Check this for a home";

/** "Not yet covered here": what each topic is, by registry key (TOPIC-37, TOPIC-38, TOPIC-41). */
export const ROUTE_ONLY_WORDS: { [topicKey: string]: { marker: string; text: string } } = {
    "council-tax-band-home": {
        marker: CHECK_THIS,
        text: "The council tax band of an exact address. It sets that home's council tax charge.",
    },
    "energy-certificate-home": {
        marker: CHECK_THIS,
        text: "The energy certificate of a home: its rating, the certificate's own running-cost estimates and suggested improvements. You need the certificate number.",
    },
    "mobile-by-network": {
        marker: CHECK_THIS,
        text: "How strong each network's mobile signal is at an address. It matters if you rely on calls or mobile data at home.",
    },
    // TOPIC-38's sentence says road noise is "shown as a layer on the map" and names rail noise; this batch has no map (FE-105) and the
    // answer holds no noise record, so neither claim is made here (rules 1 and 7). The spec's wording goes to the founder (copy-review item 14).
    noise: {
        marker: CHECK_THIS_FOR_A_HOME,
        text: "Road noise is modelled for 2021, not measured. We hold no noise figure for this postcode. For a home, check in person.",
    },
    "ground-and-mining": {
        marker: CHECK_THIS,
        text: "Whether a home is in an area affected by past coal mining. It can matter for the ground the home sits on.",
    },
};

/** The "Check this" rows inside a counted topic: Planning nearby (TOPIC-36) and Flood (TOPIC-35). */
export const CHECK_THIS_IN_TOPIC: {
    [topicKey: string]: { title: string; text: string; link: "councilPlanning" | "longTermFlood" };
} = {
    "planning-nearby": {
        title: "Article 4 directions and tree preservation orders",
        text: "We haven't checked these. An Article 4 direction can remove some building work a homeowner could otherwise do without planning permission, and a tree preservation order protects particular trees. The council holds both.",
        link: "councilPlanning",
    },
    flood: {
        title: "Long-term flood risk",
        text: "We haven't checked this. The official service covers rivers and the sea, surface water, reservoirs and groundwater where data is available, and shows the risk of an area, not a specific property.",
        link: "longTermFlood",
    },
};

/** What a "source-failed" gap says (AREA-07, AREA-47), with the flood sentence TOPIC-25 adds. */
export const SOURCE_FAILED = {
    label: "Not known right now",
    reassurance: "We don't hold a current copy of this source.",
    flood: "This is not the same as no flood risk.",
};
