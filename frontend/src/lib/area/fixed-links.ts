// The official links the result holds that no data file carries (design, agent's call 9). Each URL names the official page it came from
// and the date it was read; the radon link comes from the radon record itself (it travels with the record).

export type OfficialLink = { text: string; url: string };

export const FIXED_LINKS = {
    // docs/references/data-sources.md, "Environment Agency flood data": GOV.UK's "Check for flooding in England" (decision 0061, AREA-14).
    floodWarnings: {
        text: "Check GOV.UK flood warnings ↗",
        url: "https://check-for-flooding.service.gov.uk/",
    },
    // docs/references/data-sources.md lists https://www.gov.uk/check-long-term-flood-risk (read 16 Nov 2026, DA-22; TOPIC-35).
    longTermFlood: {
        text: "Check your long-term flood risk (gov.uk) ↗",
        url: "https://www.gov.uk/check-long-term-flood-risk",
    },
    // GOV.UK's "Find your local council" (https://www.gov.uk/find-local-council), the official place to reach a council's planning team
    // (TOPIC-36); read 5 Dec 2026.
    councilPlanning: {
        text: "Find your council's planning team ↗",
        url: "https://www.gov.uk/find-local-council",
    },
    // docs/references/data-sources.md, "Defra UK-AIR and UKHSA radon" (read 16 Nov 2026, DA-23); the record's own link says "(paid)".
    ukradon: {
        text: "Get a radon report for an address from UKradon (paid) ↗",
        url: "https://www.ukradon.org/services/address_search",
    },
    // Google's Maps URLs, "Search" action: https://developers.google.com/maps/documentation/urls/get-started (read 5 Dec 2026). The
    // query is the postcode, encoded. The documented "Display a map" action with basemap=satellite needs `center` coordinates, which a
    // postcode result does not carry, so there is no satellite link (agent's call 9; AREA-18 names "Satellite view ↗").
    googleMaps: (postcode: string): string =>
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(postcode)}`,
} as const;
