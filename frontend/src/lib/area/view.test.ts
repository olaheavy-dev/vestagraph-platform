import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { sampleAnswer } from "./sample-answers";
import type { Found, TopicRegistry } from "./types";
import { attributionParts, resultView } from "./view";

const registry = pilotTopicsJson as unknown as TopicRegistry;

function found(postcode: string): Found {
    const answer = sampleAnswer(postcode);
    if (answer?.state !== "found") throw new Error(`${postcode} is not found`);
    return answer;
}
const nb1 = () =>
    resultView(found("NB1 4XY"), registry, { sample: true, placeName: "Northbridge (synthetic)" });
const nb7 = () =>
    resultView(found("NB7 1RR"), registry, {
        sample: true,
        placeName: "Northbridge Fells (synthetic)",
    });
// No sample topic is not covered since green space left (DA-58), so these copy NB7 1RR's answer and make radon not covered: its one
// record becomes a not-covered gap and the answer's outcome for the topic says so (the count leaves it out, so Not known is 2 of 13).
function radonNotCovered(answer: Found): Found {
    const copy = structuredClone(answer);
    copy.result.topics = copy.result.topics.map((topic) =>
        topic.key === "radon" ? { ...topic, outcome: "not-covered" } : topic,
    );
    copy.result.glance = { ...copy.result.glance, notKnown: 2, coverageTotal: 13 };
    copy.records = copy.records.map((record) =>
        record.id === "NB7-1RR-AREA-RADON-1"
            ? {
                  ...record,
                  status: "not-covered",
                  label: "Radon not covered for this area (synthetic test)",
              }
            : record,
    ) as Found["records"];
    return copy;
}

const row = (view: ReturnType<typeof nb1>, key: string) => {
    const found = view.topics.find((topic) => topic.key === key);
    if (!found) throw new Error(`no row ${key}`);
    return found;
};

// The expected strings below are written from the records in packages/fixtures/data/postcode-area.json and the distances in
// area-result.json (their `display` strings), not from the code under test.

describe("resultView: At a glance", () => {
    it("quotes the counts from the answer (NB1 4XY and NB7 1RR)", () => {
        // Hand-worked in packages/fixtures/test-cases/area-glance.json (14 counted topics once air quality and green space left, DA-52, DA-58):
        // NB1 4XY 14 found of 14; NB7 1RR 11 found, 3 not known, 11 of 14, 10 gap records give 9 questions.
        expect(nb1().glance).toMatchObject({
            found: 14,
            notKnown: 0,
            coverageFound: 14,
            coverageTotal: 14,
        });
        expect(nb1().glance.questions).toHaveLength(1);
        expect(nb7().glance).toMatchObject({
            found: 11,
            notKnown: 3,
            coverageFound: 11,
            coverageTotal: 14,
        });
        expect(nb7().glance.questions).toHaveLength(9);
    });

    it("gives each question the topic of its record", () => {
        expect(nb1().glance.questions[0]).toMatchObject({
            recordId: "NB1-4XY-AREA-AMENITY-6",
            topicKey: "everyday-places",
        });
    });

    it("picks the four desktop figures from the records AREA-38 names, with their engine display strings", () => {
        const figures = nb1().glance.figures;
        expect(figures.map((figure) => [figure.slot, figure.recordId, figure.display])).toEqual([
            ["bus-stop", "NB1-4XY-AREA-TRANSPORT-STOP-1", "120 m"],
            ["rail-station", "NB1-4XY-AREA-TRANSPORT-STOP-2", "900 m"],
            ["gp-surgery", "NB1-4XY-AREA-AMENITY-10", "650 m"],
            ["primary-school", "NB1-4XY-AREA-SCHOOL-1", "450 m"],
        ]);
        expect(figures[0]?.name).toBe("Mill Court bus stop");
        expect(figures[0]?.stamp?.name).toBe("Synthetic sample, shaped like the NaPTAN stop data");
        expect(figures[3]?.stamp?.name).toBe(
            "Synthetic sample, shaped like the Get Information about Schools register",
        );
    });

    it("says Not known for a slot with no record, never a zero (NB7 1RR has no railway station or GP surgery)", () => {
        const figures = nb7().glance.figures;
        expect(figures.map((figure) => figure.slot)).toEqual([
            "bus-stop",
            "rail-station",
            "gp-surgery",
            "primary-school",
        ]);
        expect(figures[1]).toMatchObject({
            recordId: null,
            name: null,
            display: null,
            stamp: null,
        });
        expect(figures[2]).toMatchObject({ recordId: null, display: null });
        expect(figures[0]?.display).toBe("1.5 miles");
    });

    it("chooses the nearest by exact decimal metres, so 450.5 beats 1300", () => {
        const answer = structuredClone(found("NB1 4XY"));
        const stops = answer.records.filter((r) => r.id.includes("TRANSPORT-STOP"));
        const [a, b] = [stops[0], stops[2]]; // two bus stops
        if (!a || !b) throw new Error("fixture changed");
        answer.result.distances = answer.result.distances.map((d) =>
            d.recordId === a.id
                ? { ...d, metres: 1300, display: "1,300 m" }
                : d.recordId === b.id
                  ? { ...d, metres: "450.5", display: "450 m" }
                  : d,
        );
        const figure = resultView(answer, registry, { sample: true, placeName: null }).glance
            .figures[0];
        expect(figure?.recordId).toBe(b.id);
    });
});

describe("resultView: topics", () => {
    it("lists every non-route-only topic in registry order, with the Family view uncounted", () => {
        expect(nb1().topics.map((topic) => topic.key)).toEqual([
            "getting-around",
            "everyday-places",
            "places-of-worship",
            "schools",
            "family-view",
            "planning-nearby",
            "flood",
            "crime",
            "sold-nearby",
            "broadband",
            "radon",
            "council-tax-by-band",
            "housing-affordability",
            "deprivation",
            "transport-connectivity",
        ]);
        expect(row(nb1(), "family-view").outcome).toBe("uncounted");
        expect(row(nb1(), "getting-around").outcome).toBe("found");
    });

    it("has no commute row (AREA-10)", () => {
        expect(
            nb1()
                .topics.map((topic) => topic.name.toLowerCase())
                .join(" "),
        ).not.toMatch(/commute/);
    });

    it("writes each summary line from the records (NB1 4XY)", () => {
        const v = nb1();
        const lines = (key: string) => row(v, key).lines;
        expect(lines("getting-around")).toEqual(["Bus stop 120 m · Railway station 900 m"]);
        expect(lines("everyday-places")).toEqual([
            "Pharmacy 250 m · Supermarket 400 m · GP surgery 650 m",
        ]);
        expect(row(v, "everyday-places").gaps.map((gap) => gap.label)).toEqual([
            "Childcare: no record in this source",
        ]);
        expect(lines("places-of-worship")).toEqual([
            "St Anne’s Church 600 m · Quay Street Mosque 950 m · Northbridge Gurdwara 1,300 m",
        ]);
        expect(lines("schools")).toEqual(["Primary 450 m · Secondary 1,100 m"]);
        expect(lines("family-view")).toEqual(["Primary school 450 m · Park 550 m"]);
        expect(row(v, "family-view").gaps.map((gap) => gap.label)).toEqual([
            "Childcare: no record in this source",
        ]);
        expect(row(v, "family-view").note).toMatch(/^A grouping that reuses childcare/);
        expect(lines("planning-nearby")).toEqual([
            "“Replace windows at the block”: granted · 40 m",
        ]);
        expect(lines("flood")).toEqual([
            "Flood warnings change hour by hour, so we don't keep a copy.",
        ]);
        expect(lines("crime")).toEqual(["Counts within 1 mile for July and August 2026"]);
        expect(lines("sold-nearby")).toEqual(["Latest: £184,000 for a leasehold flat, July 2026"]);
        expect(lines("broadband")).toEqual([
            "Gigabit-capable broadband available at 86% of all premises (January 2026 snapshot)",
        ]);
        expect(lines("radon")).toEqual([
            "Radon potential: Class 2 (synthetic example), 2022 edition",
        ]);
        expect(lines("council-tax-by-band")).toEqual([
            "Band A £1,440 to Band H £4,320 a year (2026-27)",
        ]);
        expect(lines("housing-affordability")).toEqual([
            "Median house price is 8.44 times the median earnings of people who work in the area (2025)",
            "Council-wide average private rent: £1,387 a month (October 2026, provisional)",
        ]);
        expect(lines("deprivation")).toEqual([
            "Decile 3 of 10 for overall deprivation (2025), where 1 is the most deprived tenth of neighbourhoods in England: a rank compared with other neighbourhoods, not a measure of this street or home",
        ]);
        expect(lines("transport-connectivity")).toEqual([
            "61.07 on a scale of 0 to 100 on the published connectivity measure (2025)",
        ]);
    });

    it("writes the level each fact covers (DA-14)", () => {
        const v = nb1();
        expect(row(v, "getting-around").level).toBe("From the postcode centre");
        expect(row(v, "planning-nearby").level).toBe(
            "Applications within 500 m of the postcode centre",
        );
        expect(row(v, "sold-nearby").level).toBe("Sales within 500 m of the postcode centre");
        expect(row(v, "flood").level).toBe("This postcode");
        expect(row(v, "broadband").level).toBe("This postcode");
        expect(row(v, "radon").level).toBe("The 1 km square around this postcode");
        expect(row(v, "council-tax-by-band").level).toBe("Council area: Northbridge");
        expect(row(v, "deprivation").level).toBe("Neighbourhood: Northbridge Central 003");
    });

    it("stamps each row with the sources of its records, once each", () => {
        const names = (key: string) => row(nb1(), key).stamps.map((stamp) => stamp.name);
        expect(names("getting-around")).toEqual([
            "Synthetic sample, shaped like the NaPTAN stop data",
            "Synthetic sample, shaped like the Bus Open Data Service timetable data",
        ]);
        expect(names("schools")).toEqual([
            "Synthetic sample, shaped like the Get Information about Schools register",
            "Synthetic sample, shaped like the Ofsted inspection outcomes data",
            "Synthetic sample, shaped like the council school admissions statistics",
        ]);
        expect(names("family-view")).toEqual([
            "Synthetic sample, shaped like the Get Information about Schools register",
            "Synthetic sample, shaped like an OpenStreetMap extract",
            "Synthetic sample, shaped like the council school admissions statistics",
        ]);
        expect(names("housing-affordability")).toEqual([
            "Synthetic sample, shaped like the ONS house price to workplace-based earnings ratio",
            "Synthetic sample, shaped like the ONS Price Index of Private Rents",
        ]);
    });

    it("keeps the Check this rows for planning and long-term flood risk (TOPIC-35, TOPIC-36)", () => {
        const planning = row(nb1(), "planning-nearby").checkThis;
        expect(planning).toHaveLength(1);
        expect(planning[0]).toMatchObject({
            title: "Article 4 directions and tree preservation orders",
            link: { text: "Find your council's planning team ↗" },
        });
        expect(planning[0]?.text).toMatch(/^We haven't checked these\./);
        const flood = row(nb1(), "flood");
        expect(flood.checkThis[0]).toMatchObject({
            title: "Long-term flood risk",
            link: { text: "Check your long-term flood risk (gov.uk) ↗" },
        });
        expect(flood.links.map((link) => link.url)).toEqual([
            "https://check-for-flooding.service.gov.uk/",
        ]);
    });

    it("carries the radon record's own link and caveat", () => {
        const radon = row(nb1(), "radon");
        expect(radon.links[0]).toMatchObject({
            text: "Get a radon report for an address from UKradon (paid) ↗",
            url: "https://www.ukradon.org/services/address_search",
        });
        expect(radon.note).toMatch(/^Indicative, not definitive/);
    });

    it("never calls the Check this rows a result: they hold no figure, status or count", () => {
        for (const topic of nb1().topics)
            for (const item of topic.checkThis) expect(item.text).toMatch(/haven't checked/);
    });
});

describe("resultView: Not yet covered here", () => {
    it("holds the route-only topics with their official links (TOPIC-37, TOPIC-41)", () => {
        const rows = nb1().notYetCovered;
        expect(rows.map((r) => r.key)).toEqual([
            "council-tax-band-home",
            "energy-certificate-home",
            "mobile-by-network",
            "noise",
            "ground-and-mining",
        ]);
        const tax = rows[0];
        expect(tax).toMatchObject({
            marker: "Check this: we haven't checked it",
            text: "The council tax band of an exact address. It sets that home's council tax charge.",
            officialLink: {
                text: "Check the council tax band of a home (gov.uk) ↗",
                url: "https://www.gov.uk/council-tax-bands",
            },
        });
        expect(rows[1]).toMatchObject({
            vestagraphLink: { text: "Check an energy certificate", href: "/energy-certificate" },
        });
        expect(rows[3]?.marker).toBe("Check this for a home");
        expect(rows[3]?.text).toBe(
            "Road noise is modelled for 2021, not measured. We hold no noise figure for this postcode. For a home, check in person.",
        );
        expect(rows[2]?.officialLink.text).toBe("Ofcom's coverage checker ↗");
    });
});

describe("resultView: gaps (AREA-47, rule 7)", () => {
    it("lists NB7 1RR's radon, broadband and both affordability gaps without a clean reading", () => {
        const gaps = nb7().gaps;
        const radon = gaps.find((gap) => gap.recordId === "NB7-1RR-AREA-RADON-1");
        expect(radon).toMatchObject({
            status: "source-failed",
            label: "Not known right now",
            reassurance: "We don't hold a current copy of this source.",
        });
        expect(
            gaps.find((gap) => gap.recordId === "NB7-1RR-AREA-BROADBAND-COVERAGE-1")?.label,
        ).toBe("No broadband coverage figure for this postcode in this source (synthetic)");
        const aff = gaps
            .filter((gap) => gap.topicKey === "housing-affordability")
            .map((gap) => gap.label);
        expect(aff).toEqual([
            "No affordability ratio for this area in this source (synthetic)",
            "No average private rent for this area in this source (synthetic)",
        ]);
        const flood = gaps.find((gap) => gap.recordId === "NB7-1RR-AREA-FLOOD-RISK-POSTCODE-1");
        expect(flood?.reassurance).toBe(
            "We don't hold a current copy of this source. This is not the same as no flood risk.",
        );
    });

    it("says a not-covered record is not covered, quoting its label", () => {
        // Was the green-space record until DA-58 removed green space (24 Dec 2026); school demand is the sample's other not-covered record.
        const demand = nb7().gaps.find((gap) => gap.recordId === "NB7-1RR-AREA-SCHOOL-DEMAND-1");
        expect(demand).toMatchObject({ status: "not-covered", label: "Not covered for this area" });
        expect(demand?.reassurance).toBe(
            "Admissions figures not covered for Fellside Primary School (synthetic)",
        );
    });

    it("shows NB1 4XY's only gap (childcare) inline, with no separate list", () => {
        expect(nb1().gaps.map((gap) => gap.recordId)).toEqual(["NB1-4XY-AREA-AMENITY-6"]);
        expect(nb1().showGapsSection).toBe(false);
        expect(nb7().showGapsSection).toBe(true);
    });

    it("gives a not-known topic the line Not known right now, never an empty or clean one", () => {
        const radon = row(nb7(), "radon");
        expect(radon.outcome).toBe("not-known");
        expect(radon.lines).toEqual(["Not known right now"]);
        expect(row(nb7(), "transport-connectivity").lines).toEqual(["Not known right now"]);
        expect(row(nb7(), "broadband").lines).toEqual(["No record in this source"]);
    });

    it("counts a flood row with a failed record as not known but still shows the link row words", () => {
        const flood = row(nb7(), "flood");
        expect(flood.outcome).toBe("not-known");
        expect(flood.lines).toEqual([
            "Flood warnings change hour by hour, so we don't keep a copy.",
            "Flood risk by postcode: Not known right now",
            "This is not the same as no flood risk.",
        ]);
    });
});

describe("resultView: the rest", () => {
    it("lists check-in-person items per counted topic, never the Family view", () => {
        const items = nb1().checkInPerson;
        expect(items.map((entry) => entry.topicKey)).not.toContain("family-view");
        expect(items.map((entry) => entry.topicKey)[0]).toBe("getting-around");
        expect(items[0]?.items).toEqual(registry.topics[0]?.checkInPerson);
        expect(items.map((entry) => entry.topicKey)).not.toContain("council-tax-band-home");
    });

    it("lists places nearest first, with a walking time only where one is held", () => {
        const places = nb1().places;
        expect(places.map((place) => place.name).slice(0, 4)).toEqual([
            "Mill Court bus stop",
            "Mill Court pharmacy",
            "Quay Street bus stop",
            "Mill Road supermarket",
        ]);
        expect(places[0]).toMatchObject({
            display: "120 m",
            walking: "2 min walk",
            kind: "Bus stop",
        });
        const gurdwara = places.find((place) => place.name === "Northbridge Gurdwara");
        expect(gurdwara).toMatchObject({
            display: "1,300 m",
            walking: "Walking time not recorded",
            kind: "Place of worship",
        });
    });

    it("describes How we got this from the records", () => {
        const how = nb1().howWeGotThis;
        expect(how.widerAreas).toEqual(["Northbridge Central 003", "the Northbridge council area"]);
        expect(how.lines.map((line) => line.topicKey)).toContain("energy-certificate-home");
        expect(how.lines.find((line) => line.topicKey === "noise")?.links[0]?.text).toBe(
            "Government road and rail noise mapping (gov.uk) ↗",
        );
        expect(nb7().howWeGotThis.widerAreas).toEqual([
            "Northbridge Fells 001",
            "Fellshire Council",
        ]);
    });

    it("puts a topic's recorded limit in How we got this where the specifications put it (TOPIC-44, TOPIC-50, TOPIC-52, TOPIC-54)", () => {
        const limits = (key: string) =>
            nb1().howWeGotThis.lines.find((line) => line.topicKey === key)?.limits;
        expect(limits("getting-around")).toEqual([
            "Departure times do not establish that a bus runs on time, is not full, or runs on a bank holiday or school holiday. The timetable can change.",
        ]);
        expect(limits("flood")).toEqual([
            "Published counts of properties per likelihood category are not a property-level result and not one verdict for the postcode. They do not establish whether this home floods, and each flood type is kept separate.",
        ]);
        expect(limits("council-tax-by-band")).toEqual([
            "Charges by band for the whole council. They do not establish which band any one home is in or the bill for it.",
        ]);
        expect(limits("transport-connectivity")).toEqual([
            "A published position for an area. It does not establish journey times, frequency or whether a service runs when you need it.",
        ]);
        // Other topics, and a topic with no recorded fact, add none.
        expect(limits("schools")).toEqual([]);
        expect(nb7().howWeGotThis.lines.find((line) => line.topicKey === "flood")?.limits).toEqual(
            [],
        );
    });

    it("reads the council from the result's records (open item 2)", () => {
        expect(nb1().council).toEqual({ name: "Northbridge (synthetic)", code: "E06999001" });
        expect(nb7().council).toEqual({ name: "Fellshire Council (synthetic)", code: null });
    });

    it("is not every-source-unavailable for either sample", () => {
        expect(nb1().everySourceUnavailable).toBe(false);
        expect(nb7().everySourceUnavailable).toBe(false);
    });

    it("carries the postcode, place name and sample flag", () => {
        expect(nb1()).toMatchObject({
            postcode: "NB1 4XY",
            placeName: "Northbridge (synthetic)",
            sample: true,
        });
    });
});

describe("resultView: a real answer that differs from the sample (Review Focus 2)", () => {
    function without(recordId: string, ...path: string[]): Found {
        const answer = structuredClone(found("NB1 4XY"));
        const record = answer.records.find((entry) => entry.id === recordId);
        if (!record) throw new Error(recordId);
        let target = record.value as Record<string, unknown>;
        for (const key of path.slice(0, -1)) target = target[key] as Record<string, unknown>;
        delete target[path[path.length - 1] as string];
        return answer;
    }
    const lineOf = (answer: Found, key: string) =>
        row(resultView(answer, registry, { sample: false, placeName: null }), key).lines.join(" ");

    it.each([
        ["NB1-4XY-AREA-SOLD-PRICE-2", "pricePence", "sold-nearby"],
        ["NB1-4XY-AREA-BROADBAND-COVERAGE-1", "gigabitCapablePercent", "broadband"],
        ["NB1-4XY-AREA-RADON-1", "classLabel", "radon"],
        ["NB1-4XY-AREA-AFFORDABILITY-1", "ratio", "housing-affordability"],
        ["NB1-4XY-AREA-DEPRIVATION-RANK-1", "decile", "deprivation"],
        ["NB1-4XY-AREA-TRANSPORT-CONNECTIVITY-1", "score", "transport-connectivity"],
        ["NB1-4XY-AREA-PLANNING-1", "applicationStatus", "planning-nearby"],
    ])("%s without %s still renders and says Not known there", (id, field, key) => {
        const line = lineOf(without(id, field), key);
        expect(line).toContain("Not known");
    });

    it("reads a council tax record with no bands as Not known", () => {
        const answer = without("NB1-4XY-AREA-COUNCIL-TAX-1", "bands");
        expect(lineOf(answer, "council-tax-by-band")).toContain("Not known");
    });

    it("reads a crime record with no month as Not known", () => {
        const answer = structuredClone(found("NB1 4XY"));
        for (const record of answer.records)
            if (record.topic === "crime") delete (record.value as Record<string, unknown>).month;
        expect(lineOf(answer, "crime")).toContain("Not known");
    });

    it("renders a stop with no distance as Not known, not a zero", () => {
        const answer = structuredClone(found("NB1 4XY"));
        answer.result.distances = answer.result.distances.filter(
            (d) => !d.recordId.includes("TRANSPORT-STOP"),
        );
        expect(lineOf(answer, "getting-around")).toContain("Not known");
        expect(lineOf(answer, "getting-around")).not.toMatch(/\b0 m\b/);
    });
});

describe("resultView: the search distance in a gap (TOPIC-09, DA-20)", () => {
    const label = (view: ReturnType<typeof nb7>, recordId: string) =>
        view.gaps.find((gap) => gap.recordId === recordId)?.label;

    it("quotes the answer's search distance in a place search's gap", () => {
        // area-result.json (NB7 1RR): the supermarket search looked 3.1 miles, the sold-price search 500 m.
        expect(label(nb7(), "NB7-1RR-AREA-AMENITY-2")).toBe(
            "No supermarket found within 3.1 miles in this source (synthetic)",
        );
        // A "nearby" label is the record's own wording, quoted by REPORT-11 and the compare page as it stands; it is not changed.
        expect(label(nb7(), "NB7-1RR-AREA-SOLD-PRICE-1")).toBe(
            "No sold prices nearby in this source (synthetic)",
        );
    });

    it("takes the distance from the answer, never from the page: a changed display is quoted as it is", () => {
        const answer = structuredClone(found("NB7 1RR"));
        const entry = answer.result.searchDistances.find(
            (item) => item.recordId === "NB7-1RR-AREA-AMENITY-2",
        );
        if (!entry) throw new Error("no search distance");
        entry.display = "7 furlongs";
        entry.metres = 1;
        const view = resultView(answer, registry, { sample: true, placeName: null });
        expect(label(view, "NB7-1RR-AREA-AMENITY-2")).toBe(
            "No supermarket found within 7 furlongs in this source (synthetic)",
        );
    });

    it("leaves a gap with no search distance in its own words, and never adds a distance to one that is not an empty search", () => {
        expect(label(nb7(), "NB7-1RR-AREA-BROADBAND-COVERAGE-1")).toBe(
            "No broadband coverage figure for this postcode in this source (synthetic)",
        );
        expect(label(nb7(), "NB7-1RR-AREA-RADON-1")).toBe("Not known right now");
    });

    it("never says the distance twice, whatever the label already holds", () => {
        const answer = structuredClone(found("NB7 1RR"));
        const record = answer.records.find((r) => r.id === "NB7-1RR-AREA-AMENITY-2");
        if (!record) throw new Error("no record");
        record.label = "No supermarket found within 3.1 miles in this source";
        const view = resultView(answer, registry, { sample: true, placeName: null });
        expect(label(view, "NB7-1RR-AREA-AMENITY-2")).toBe(
            "No supermarket found within 3.1 miles in this source",
        );
        record.label = "No supermarket found within 5 km in this source";
        const other = resultView(answer, registry, { sample: true, placeName: null });
        expect(label(other, "NB7-1RR-AREA-AMENITY-2")).toBe(
            "No supermarket found within 5 km in this source",
        );
    });

    it("adds no wording of its own to a label with no 'in this source' to put the distance in", () => {
        const answer = structuredClone(found("NB7 1RR"));
        const record = answer.records.find((r) => r.id === "NB7-1RR-AREA-AMENITY-2");
        if (!record) throw new Error("no record");
        record.label = "No supermarket recorded";
        const view = resultView(answer, registry, { sample: true, placeName: null });
        const gap = view.gaps.find((g) => g.recordId === "NB7-1RR-AREA-AMENITY-2");
        expect(gap?.label).toBe("No supermarket recorded");
        expect(gap).not.toHaveProperty("searchDistance");
    });

    it("keeps the row's own inline gap line as the board draws it (Childcare: no record in this source)", () => {
        expect(row(nb1(), "everyday-places").gaps.map((gap) => gap.label)).toEqual([
            "Childcare: no record in this source",
        ]);
    });

    it("quotes the border flag from the answer", () => {
        expect(nb1().crossesBorder).toBe(false);
        const answer = structuredClone(found("NB1 4XY"));
        answer.result.crossesBorder = true;
        expect(resultView(answer, registry, { sample: false, placeName: null }).crossesBorder).toBe(
            true,
        );
    });
});

describe("resultView: the council-wide rent line (TOPIC-33, TOPIC-34)", () => {
    it("adds the rent line, quoted from the council's caption, under the ratio (NB1 4XY)", () => {
        // area-result.json, NB1 4XY, councilRent values: toValue 1387, toPeriod 2026-10, provisionalPoints 2.
        expect(row(nb1(), "housing-affordability").lines).toEqual([
            "Median house price is 8.44 times the median earnings of people who work in the area (2025)",
            "Council-wide average private rent: £1,387 a month (October 2026, provisional)",
        ]);
        expect(row(nb1(), "housing-affordability").note).toBe(
            "A council-wide average, not this street. It does not say what any one home would rent for.",
        );
    });

    it("quotes whatever the caption says, never a figure of its own", () => {
        const answer = structuredClone(found("NB1 4XY"));
        Object.assign(answer.result.councilRent.values, {
            toValue: "1500",
            toPeriod: "2026-11",
            provisionalPoints: "0",
        });
        const view = resultView(answer, registry, { sample: false, placeName: null });
        expect(row(view, "housing-affordability").lines[1]).toBe(
            "Council-wide average private rent: £1,500 a month (November 2026)",
        );
    });

    it("shows no rent line and no zero for a postcode whose council has no rent (NB7 1RR)", () => {
        const lines = row(nb7(), "housing-affordability").lines;
        expect(lines.join(" ")).not.toMatch(/Council-wide average private rent|£0|\b0\b/);
        expect(
            nb7()
                .gaps.filter((gap) => gap.recordId === "NB7-1RR-AREA-COUNCIL-RENT-1")
                .map((gap) => gap.label),
        ).toEqual(["No average private rent for this area in this source (synthetic)"]);
    });

    it("reads Not known when the council is known but its caption holds no figure", () => {
        const answer = structuredClone(found("NB1 4XY"));
        answer.result.councilRent = {
            councilCode: "E06999001",
            kind: "missing",
            values: { topic: "rent", pattern: "missing", reason: "no-record-in-source" },
        };
        const view = resultView(answer, registry, { sample: false, placeName: null });
        expect(row(view, "housing-affordability").lines[1]).toBe(
            "Council-wide average private rent: Not known",
        );
    });
});

describe("resultView: real-data shapes (F1b, FE-110)", () => {
    const CRIME_NOTE =
        "This police force publishes some crimes without a location, so this count may be lower than the real figure.";
    const lineOf = (answer: Found, key: string) =>
        row(resultView(answer, registry, { sample: false, placeName: null }), key).lines;

    it("crime note drawn with the count", () => {
        const answer = structuredClone(found("NB1 4XY"));
        for (const record of answer.records) if (record.topic === "crime") record.note = CRIME_NOTE;
        const lines = lineOf(answer, "crime");
        expect(lines[0]).toContain("Counts within 1 mile for");
        expect(lines).toContain(CRIME_NOTE);
        expect(lines.filter((line) => line === CRIME_NOTE)).toHaveLength(1);
    });

    it("draws no crime note when the record has none", () => {
        expect(lineOf(structuredClone(found("NB1 4XY")), "crime").join(" ")).not.toContain(
            "may be lower",
        );
    });

    it("connectivity shows the score", () => {
        const lines = lineOf(structuredClone(found("NB1 4XY")), "transport-connectivity");
        expect(lines.join(" ")).toContain("61.07 on a scale of 0 to 100");
        expect(lines.join(" ")).not.toContain("Decile");
        expect(lines.join(" ")).not.toContain("Not known");
    });

    it("names the neighbourhood, not its code, when a name is known", () => {
        const answer = structuredClone(found("NB1 4XY"));
        for (const record of answer.records) {
            if (record.topic === "deprivation-rank") record.sourceRecordId = "E01999011";
            if (record.topic === "transport-connectivity") {
                record.level = { kind: "neighbourhood", areaName: "E01999011" };
                record.label = "Public transport connectivity score, E01999011";
            }
        }
        const view = resultView(answer, registry, { sample: false, placeName: null });
        expect(row(view, "transport-connectivity").level).toBe(
            "Neighbourhood: Northbridge Central 003",
        );
    });

    it("keeps a different neighbourhood's code as a code: no name is borrowed from another neighbourhood", () => {
        const answer = structuredClone(found("NB1 4XY"));
        for (const record of answer.records) {
            if (record.topic === "deprivation-rank") record.sourceRecordId = "E01999011";
            if (record.topic === "transport-connectivity") {
                record.level = { kind: "neighbourhood", areaName: "E01999099" };
                record.label = "Public transport connectivity score, E01999099";
            }
        }
        const view = resultView(answer, registry, { sample: false, placeName: null });
        expect(row(view, "transport-connectivity").level).toBe("Neighbourhood: E01999099");
    });

    it("rent line with no figure says not known", () => {
        const answer = structuredClone(found("NB1 4XY"));
        answer.result.councilRent = {
            councilCode: null,
            kind: "missing",
            values: { topic: "rent", pattern: "missing", reason: "not-known" },
        };
        expect(lineOf(answer, "housing-affordability")).toContain(
            "Council-wide average private rent: Not known",
        );
    });
});

// The area figures (DA-48) are worked out by the area package and quoted from the answer; these tests compare the view with the
// answer's own values (never a number worked out here) and damage a copy of the answer for each missing or failed state.
describe("resultView: the area figures from the answer (DA-48)", () => {
    const PLACE_TOPICS = ["transport-stop", "amenity", "school"];
    const copy = (postcode: string) => structuredClone(found(postcode));
    const viewOf = (answer: Found) =>
        resultView(answer, registry, { sample: true, placeName: null });
    type Optional = { heldPlaces?: unknown };

    it("quotes the places-held count from the answer (NB1 4XY and NB7 1RR)", () => {
        expect(nb1().placesHeld).toBe(found("NB1 4XY").result.heldPlaces.count);
        expect(nb7().placesHeld).toBe(found("NB7 1RR").result.heldPlaces.count);
    });

    it("hides the count when the answer carries no places held (founder, DA-48 note: 'Hide the count')", () => {
        const answer = copy("NB1 4XY");
        delete (answer.result as Optional).heldPlaces;
        expect(viewOf(answer).placesHeld).toBeNull();
    });

    it.each(["source-failed", "not-covered"] as const)(
        "hides the count when a place record is %s (the place data failed or is missing)",
        (status) => {
            const answer = copy("NB1 4XY");
            const place = answer.records.find((record) => record.topic === "school");
            if (!place) throw new Error("no school record");
            place.status = status;
            expect(viewOf(answer).placesHeld).toBeNull();
        },
    );

    it("hides the count when the answer holds no place record at all (nothing was looked up)", () => {
        const answer = copy("NB1 4XY");
        answer.records = answer.records.filter((record) => !PLACE_TOPICS.includes(record.topic));
        expect(viewOf(answer).placesHeld).toBeNull();
    });

    it("shows a real 0 when the sources loaded and found no place (no record in source)", () => {
        const answer = copy("NB1 4XY");
        for (const record of answer.records)
            if (PLACE_TOPICS.includes(record.topic)) record.status = "no-record-in-source";
        answer.result.heldPlaces = { count: 0, farthestMetres: null, bars: [] };
        expect(viewOf(answer).placesHeld).toBe(0);
    });

    it("gives each place the answer's bar percent, and every listed place with a bar has its own (NB1 4XY, NB7 1RR)", () => {
        for (const postcode of ["NB1 4XY", "NB7 1RR"]) {
            const answer = found(postcode);
            const percents = new Map(
                answer.result.heldPlaces.bars.map((bar) => [bar.recordId, bar.percent]),
            );
            const places = viewOf(answer).places;
            for (const place of places)
                expect(place.bar).toBe(percents.get(place.recordId) ?? null);
            expect(places.filter((place) => place.bar !== null)).toHaveLength(percents.size);
        }
    });

    it("gives a place with no bar entry no bar, never 0 (rule 7), and keeps a real 0", () => {
        const answer = copy("NB1 4XY");
        const [first, second] = answer.result.heldPlaces.bars;
        if (!first || !second) throw new Error("too few bars");
        answer.result.heldPlaces.bars = [{ recordId: first.recordId, percent: 0 }];
        const places = viewOf(answer).places;
        expect(places.find((place) => place.recordId === first.recordId)?.bar).toBe(0);
        expect(places.find((place) => place.recordId === second.recordId)?.bar).toBeNull();
    });

    it("gives every place no bar when the answer carries no places held", () => {
        const answer = copy("NB1 4XY");
        delete (answer.result as Optional).heldPlaces;
        expect(viewOf(answer).places.every((place) => place.bar === null)).toBe(true);
    });

    it("has no green-space row or bar: green space left the product (DA-58)", () => {
        expect(nb1().topics.map((topic) => topic.key)).not.toContain("green-space");
        expect("greenSpaceBar" in found("NB1 4XY").result).toBe(false);
    });
});

// Real places (6C, 6D): a real record carries its own kind in words (`kindLabel`) and its source's attribution line. These tests change a
// copy of the sample answer to look like one; the page's own words stay for a record with none, so the sample looks as it always did.
describe("resultView: real places with their own kind words (6D)", () => {
    const copy = () => structuredClone(found("NB1 4XY"));
    const viewOf = (answer: Found) =>
        resultView(answer, registry, { sample: true, placeName: null });
    const OGL =
        "Contains public sector information licensed under the Open Government Licence v3.0.";
    type Loose = { value: Record<string, unknown>; source: { attribution?: string } };
    const setTransport = (answer: Found, id: string, over: Record<string, unknown>) => {
        const record = answer.records.find((r) => r.id === id) as unknown as Loose | undefined;
        if (!record) throw new Error(`no record ${id}`);
        Object.assign(record.value, over);
        return record;
    };
    const place = (view: ReturnType<typeof viewOf>, id: string) => {
        const found = view.places.find((p) => p.recordId === id);
        if (!found) throw new Error(`no place ${id}`);
        return found;
    };
    const BUS = "NB1-4XY-AREA-TRANSPORT-STOP-1";

    it("shows the answer's kindLabel as the kind (hail-and-ride section, not 'Hail-and-ride')", () => {
        const answer = copy();
        setTransport(answer, BUS, {
            stopType: "hail-and-ride",
            kindLabel: "Hail-and-ride section",
        });
        expect(place(viewOf(answer), BUS).kind).toBe("Hail-and-ride section");
    });

    it("shows a school's kindLabel, not 'Not-applicable school'", () => {
        const answer = copy();
        const id = "NB1-4XY-AREA-SCHOOL-1";
        setTransport(answer, id, { phase: "not-applicable", kindLabel: "School, academy" });
        expect(place(viewOf(answer), id).kind).toBe("School, academy");
    });

    it("keeps the sample's own words where there is no kindLabel", () => {
        expect(place(nb1(), BUS).kind).toBe("Bus stop");
        expect(place(nb1(), "NB1-4XY-AREA-TRANSPORT-STOP-2").kind).toBe("Railway station");
        expect(place(nb1(), "NB1-4XY-AREA-SCHOOL-1").kind).toMatch(/ school$/);
    });

    it("ignores an empty kindLabel", () => {
        const answer = copy();
        setTransport(answer, BUS, { kindLabel: "  " });
        expect(place(viewOf(answer), BUS).kind).toBe("Bus stop");
    });

    it.each([
        ["rail-station", "rail"],
        ["tram-metro-stop", "rail"],
        ["bus-stop", "bus"],
        ["street-stop", "bus"],
        ["hail-and-ride", "bus"],
        ["flexible-zone", "bus"],
        ["bus-station", "bus"],
        ["ferry-terminal", "bus"],
    ])("draws a %s stop with the %s icon (there is no ferry icon yet)", (stopType, icon) => {
        const answer = copy();
        setTransport(answer, BUS, { stopType });
        expect(place(viewOf(answer), BUS).icon).toBe(icon);
    });

    it("gives no attribution for the sample, which carries none", () => {
        expect(nb1().placesAttribution).toEqual([]);
    });

    it("quotes each place's attribution line once, from the answer", () => {
        const answer = copy();
        for (const id of [BUS, "NB1-4XY-AREA-TRANSPORT-STOP-2"]) {
            setTransport(answer, id, {}).source.attribution = OGL;
        }
        expect(viewOf(answer).placesAttribution).toEqual([OGL]);
    });

    it("lists the line of a different source separately", () => {
        const answer = copy();
        setTransport(answer, BUS, {}).source.attribution = OGL;
        setTransport(answer, "NB1-4XY-AREA-SCHOOL-1", {}).source.attribution = "Another line.";
        expect(viewOf(answer).placesAttribution).toEqual([OGL, "Another line."]);
    });

    it("keeps a stale place as a row with its distance, its attribution line and its place in the count (DA-54)", () => {
        const answer = copy();
        const record = setTransport(answer, BUS, {});
        record.source.attribution = OGL;
        (record as unknown as { status: string }).status = "stale";
        const view = viewOf(answer);
        expect(place(view, BUS).display).toBe(place(viewOf(copy()), BUS).display);
        expect(place(view, BUS).bar).not.toBeNull();
        expect(view.placesAttribution).toEqual([OGL]);
        expect(view.placesHeld).toBe(answer.result.heldPlaces.count);
    });

    it("gathers the one stale line of a late place source from its records, once (DA-54)", () => {
        const answer = copy();
        const line = "This list may be out of date. NaPTAN data is from 14 December 2026.";
        for (const id of [BUS, "NB1-4XY-AREA-TRANSPORT-STOP-2"]) {
            (setTransport(answer, id, {}) as unknown as { staleNote: string }).staleNote = line;
        }
        expect(viewOf(answer).placesStale).toEqual([line]);
        expect(nb1().placesStale).toEqual([]);
    });

    it("leaves out the line of a place that is not a fact (a gap shows no line)", () => {
        const answer = copy();
        const record = setTransport(answer, BUS, {});
        record.source.attribution = OGL;
        (record as unknown as { status: string }).status = "source-failed";
        expect(viewOf(answer).placesAttribution).toEqual([]);
    });

    it("fills the Getting around line with a tram or metro stop, a street stop and a ferry, using their own words", () => {
        const answer = copy();
        setTransport(answer, BUS, {
            stopType: "street-stop",
            kindLabel: "Bus, coach or tram stop",
        });
        setTransport(answer, "NB1-4XY-AREA-TRANSPORT-STOP-2", {
            stopType: "tram-metro-stop",
            kindLabel: "Tram, metro or underground stop",
        });
        const text = viewOf(answer)
            .topics.find((t) => t.key === "getting-around")
            ?.lines.join(" ");
        expect(text).toContain("Bus, coach or tram stop 120 m");
        expect(text).toContain("Tram, metro or underground stop 900 m");
    });
});

describe("resultView: real kinds in the summary lines (6D review fixes)", () => {
    const answerOf = () => structuredClone(found("NB1 4XY"));
    const lineOf = (answer: Found, key: string) =>
        resultView(answer, registry, { sample: true, placeName: null })
            .topics.find((t) => t.key === key)
            ?.lines.join(" ");
    const edit = (answer: Found, id: string, over: Record<string, unknown>) => {
        const record = answer.records.find((r) => r.id === id);
        if (!record) throw new Error(`no record ${id}`);
        Object.assign(record.value as Record<string, unknown>, over);
    };
    const keepStops = (answer: Found, ...ids: string[]) => {
        answer.records = answer.records.filter(
            (r) => r.topic !== "transport-stop" || ids.includes(r.id),
        );
    };
    const STOP_1 = "NB1-4XY-AREA-TRANSPORT-STOP-1";
    const STOP_2 = "NB1-4XY-AREA-TRANSPORT-STOP-2";

    it("a postcode served only by a hail-and-ride section says so, not 'Not known' (the Places list shows it too)", () => {
        const answer = answerOf();
        keepStops(answer, STOP_1);
        edit(answer, STOP_1, { stopType: "hail-and-ride", kindLabel: "Hail-and-ride section" });
        expect(lineOf(answer, "getting-around")).toBe("Hail-and-ride section 120 m");
    });

    it.each([
        ["hail-and-ride", "Hail-and-ride section"],
        ["flexible-zone", "Flexible bus zone"],
        ["bus-station", "Bus or coach station"],
        ["tram-metro-stop", "Tram, metro or underground stop"],
        ["street-stop", "Bus, coach or tram stop"],
        ["ferry-terminal", "Ferry terminal"],
    ])("a %s with no kindLabel falls back to the wording file's words (%s)", (stopType, words) => {
        const answer = answerOf();
        keepStops(answer, STOP_1);
        edit(answer, STOP_1, { stopType });
        expect(lineOf(answer, "getting-around")).toBe(`${words} 120 m`);
    });

    it("lists the kinds nearest first, whatever their kind (ordering only)", () => {
        const answer = answerOf();
        keepStops(answer, STOP_1, STOP_2);
        edit(answer, STOP_1, { stopType: "rail-station" }); // 120 m
        edit(answer, STOP_2, {
            stopType: "tram-metro-stop",
            kindLabel: "Tram, metro or underground stop",
        }); // 900 m
        expect(lineOf(answer, "getting-around")).toBe(
            "Railway station 120 m · Tram, metro or underground stop 900 m",
        );
    });

    it("keeps the glance's bus stop slot to bus stops: a street stop may be a tram stop", () => {
        const answer = answerOf();
        keepStops(answer, STOP_1);
        edit(answer, STOP_1, { stopType: "street-stop", kindLabel: "Bus, coach or tram stop" });
        const slot = resultView(answer, registry, {
            sample: true,
            placeName: null,
        }).glance.figures.find((f) => f.slot === "bus-stop");
        expect(slot?.recordId).toBeNull();
    });

    it("the Schools line quotes each phase's own words from the answer, never a raw code or 'Phase not stated'", () => {
        const answer = answerOf();
        edit(answer, "NB1-4XY-AREA-SCHOOL-1", {
            phase: "primary",
            kindLabel: "Primary school, academy",
        });
        edit(answer, "NB1-4XY-AREA-SCHOOL-2", {
            phase: "not-applicable",
            kindLabel: "School, special academy",
        });
        const line = lineOf(answer, "schools") ?? "";
        expect(line).toContain("Primary school, academy 450 m");
        expect(line).toContain("School, special academy 1,100 m");
        expect(line).not.toMatch(/not-applicable|Phase not stated/);
    });

    it("the Schools line keeps the sample's words where there is no kindLabel", () => {
        expect(lineOf(answerOf(), "schools")).toContain("Primary 450 m");
    });
});

// OpenStreetMap places on a real postcode (batch 7, 7D; #133). These tests change a copy of the sample answer to look like the API's real
// answer (7C): every amenity record carries the register's credit line (7R), a park measured to its outline carries the wording's edge
// method, and there is no childcare row (DA-51, founder: "Leave it out"). Every expected string is written from those inputs and the
// wording files (area-record-wording.json, pilot-topics.json subtypeNames, source-register.json attribution), not from the code under test.
describe("resultView: OpenStreetMap places on a real postcode (7D)", () => {
    const OSM =
        "© OpenStreetMap contributors. The data is available under the Open Database Licence (ODbL). https://www.openstreetmap.org/copyright";
    const EDGE = "to the nearest edge of the park, straight-line from the postcode centre";
    const STRAIGHT = "straight-line from the postcode centre";
    const CHILDCARE = "NB1-4XY-AREA-AMENITY-6";
    const PARK = "NB1-4XY-AREA-AMENITY-2";
    type Loose = { value?: Record<string, unknown>; source: { attribution?: string } };
    const viewOf = (answer: Found) =>
        resultView(answer, registry, { sample: false, placeName: null });
    /** The sample answer as the API would send it for a real postcode: no childcare row, the credit on each amenity, real methods. */
    const real = (): Found => {
        const answer = structuredClone(found("NB1 4XY"));
        answer.records = answer.records.filter((record) => record.id !== CHILDCARE);
        for (const record of answer.records) {
            if (record.topic !== "amenity") continue;
            const loose = record as unknown as Loose;
            loose.source.attribution = OSM;
            if (loose.value)
                Object.assign(loose.value, {
                    distanceMethod: STRAIGHT,
                    measuredTo: "postcode-centre",
                });
        }
        return answer;
    };
    const record = (answer: Found, id: string) => {
        const found = answer.records.find((entry) => entry.id === id);
        if (!found) throw new Error(`no record ${id}`);
        return found as unknown as Loose & { label: string; status: string };
    };
    const place = (view: ReturnType<typeof viewOf>, id: string) => {
        const found = view.places.find((entry) => entry.recordId === id);
        if (!found) throw new Error(`no place ${id}`);
        return found;
    };

    it("real postcode without childcare keeps the count", () => {
        // The count is the answer's input (heldPlaces.count); the missing childcare row is expected on a real postcode (DA-51), so every
        // place record left says its source answered and the count is shown as given, never hidden and never 0.
        const answer = real();
        const view = viewOf(answer);
        expect(answer.result.heldPlaces.count).toBeGreaterThan(0);
        expect(view.placesHeld).toBe(answer.result.heldPlaces.count);
        // No childcare line anywhere: the Everyday places and Family view rows draw no gap for it.
        for (const key of ["everyday-places", "family-view"])
            expect(row(view, key).gaps.map((gap) => gap.label)).toEqual([]);
        expect(JSON.stringify(view)).not.toMatch(/childcare: /i);
    });

    it("unnamed place shows the plain label", () => {
        // The job's plain label for a park with no name, brand, operator or official name (DA-51: "<Subtype> (no name recorded)").
        const answer = real();
        const park = record(answer, PARK);
        park.label = "Park (no name recorded)";
        if (park.value) park.value.name = "Park (no name recorded)";
        const shown = place(viewOf(answer), PARK);
        expect(shown.name).toBe("Park (no name recorded)");
        expect(shown.kind).toBe("Park");
    });

    it("names each new subtype from the registry and draws its own icon", () => {
        const view = viewOf(real());
        // subtypeNames: "police station", "place of worship", "park", "supermarket", "GP surgery", capitalised as the page does.
        expect(place(view, "NB1-4XY-AREA-AMENITY-5")).toMatchObject({
            kind: "Police station",
            icon: "police",
        });
        expect(place(view, "NB1-4XY-AREA-AMENITY-7")).toMatchObject({
            kind: "Place of worship",
            icon: "worship",
        });
        expect(place(view, PARK)).toMatchObject({ kind: "Park", icon: "park" });
        expect(place(view, "NB1-4XY-AREA-AMENITY-1")).toMatchObject({
            kind: "Supermarket",
            icon: "shop",
        });
        expect(place(view, "NB1-4XY-AREA-AMENITY-4")).toMatchObject({
            kind: "GP surgery",
            icon: "health",
        });
    });

    it("quotes the OpenStreetMap credit once, under the places", () => {
        expect(viewOf(real()).placesAttribution).toEqual([OSM]);
    });

    it("splits the credit so its copyright page is a link and the words stay as given", () => {
        expect(attributionParts(OSM)).toEqual([
            {
                text: "© OpenStreetMap contributors. The data is available under the Open Database Licence (ODbL). ",
                url: null,
            },
            {
                text: "https://www.openstreetmap.org/copyright",
                url: "https://www.openstreetmap.org/copyright",
            },
        ]);
        // A full stop after an address stays text; an http address and a line with none stay text.
        expect(attributionParts("See https://example.org/terms.")).toEqual([
            { text: "See ", url: null },
            { text: "https://example.org/terms", url: "https://example.org/terms" },
            { text: ".", url: null },
        ]);
        expect(attributionParts("See http://example.org")).toEqual([
            { text: "See http://example.org", url: null },
        ]);
        // Pre-push review P3-4: a closing bracket after the address stays text; one the address opened stays in it.
        expect(attributionParts("(see https://example.org/terms).")).toEqual([
            { text: "(see ", url: null },
            { text: "https://example.org/terms", url: "https://example.org/terms" },
            { text: ").", url: null },
        ]);
        expect(attributionParts("See https://en.wikipedia.org/wiki/Foo_(bar)")).toEqual([
            { text: "See ", url: null },
            {
                text: "https://en.wikipedia.org/wiki/Foo_(bar)",
                url: "https://en.wikipedia.org/wiki/Foo_(bar)",
            },
        ]);
    });

    it("Family view's park summary names a nearest-edge measure (draft wording, B7-11)", () => {
        // Inputs: the sample park's distance reads "550 m" (line 153's sample expectation); the method is the wording's edge method.
        const answer = real();
        const park = record(answer, PARK);
        if (park.value)
            Object.assign(park.value, { distanceMethod: EDGE, measuredTo: "nearest-edge" });
        const family = row(viewOf(answer), "family-view");
        expect(family.lines).toEqual([`Primary school 450 m \u00b7 Park 550 m (measured ${EDGE})`]);
        // Measured from the postcode centre, the park line stays as it was.
        expect(row(viewOf(real()), "family-view").lines).toEqual([
            "Primary school 450 m \u00b7 Park 550 m",
        ]);
    });

    it("says a park's own method when it is measured to its nearest edge, and only then", () => {
        const answer = real();
        const park = record(answer, PARK);
        if (park.value)
            Object.assign(park.value, { distanceMethod: EDGE, measuredTo: "nearest-edge" });
        const view = viewOf(answer);
        expect(place(view, PARK).method).toBe(EDGE);
        expect(view.places.filter((entry) => entry.method !== null)).toHaveLength(1);
        expect(view.otherDistanceMethods).toEqual([EDGE]);
        // A place measured to the postcode centre (the wording's straight line, or the sample's) says nothing more.
        expect(viewOf(real()).otherDistanceMethods).toEqual([]);
        expect(nb1().places.every((entry) => entry.method === null)).toBe(true);
        expect(nb1().otherDistanceMethods).toEqual([]);
    });

    it("words a subtype with no place by its own label, with the distance searched (TOPIC-09)", () => {
        // 7C's record for a subtype with none inside the limit: the wording's subtypeLabel with "hospital" put in; the search distance
        // is the answer's own display string for that record (an input here).
        const answer = real();
        const gap = structuredClone(record(answer, "NB1-4XY-AREA-AMENITY-1")) as unknown as {
            id: string;
            subtype: string;
            status: string;
            label: string;
            value?: unknown;
        };
        gap.id = "REAL-HOSPITAL-GAP";
        gap.subtype = "hospital";
        gap.status = "no-record-in-source";
        gap.label = "No hospital found in this source";
        delete gap.value;
        answer.records.push(gap as unknown as Found["records"][number]);
        answer.result.searchDistances.push({ recordId: gap.id, display: "3.1 miles" } as never);
        const view = viewOf(answer);
        expect(view.gaps.find((entry) => entry.recordId === gap.id)?.label).toBe(
            "No hospital found within 3.1 miles in this source",
        );
        expect(row(view, "everyday-places").gaps.map((entry) => entry.label)).toEqual([
            "Hospital: no record in this source",
        ]);
        expect(JSON.stringify(view)).not.toMatch(/none nearby|\b0 (m|places)\b/i);
    });

    it("hides the places and the count when the OpenStreetMap source is missing (each subtype source-failed)", () => {
        const answer = real();
        for (const entry of answer.records) {
            if (entry.topic !== "amenity") continue;
            entry.status = "source-failed";
            entry.label = "Nearby places not known right now";
            delete (entry as unknown as Loose).value;
            delete (entry as unknown as Loose).source.attribution;
        }
        const view = viewOf(answer);
        expect(view.placesHeld).toBeNull();
        expect(view.places.some((entry) => entry.recordId.includes("AMENITY"))).toBe(false);
        expect(view.placesAttribution).toEqual([]);
    });
});

// Review I1 (7D fix round 1): which places say their own method follows the record's `measuredTo`, never the method's words. The wording
// review may change "straight-line" to "straight line" (or anything else); no row, caption or How we got this line may change with it.
describe("resultView: a place's own method follows measuredTo, not the words (7D, I1)", () => {
    const viewOf = (answer: Found) =>
        resultView(answer, registry, { sample: false, placeName: null });
    const withMethods = (words: string) => {
        const answer = structuredClone(found("NB1 4XY"));
        for (const record of answer.records) {
            const value = record.value as Record<string, unknown> | undefined;
            if (!value || typeof value.distanceMethod !== "string") continue;
            if (!["transport-stop", "school", "amenity"].includes(record.topic)) continue;
            Object.assign(value, { distanceMethod: words, measuredTo: "postcode-centre" });
        }
        return answer;
    };

    it.each([
        "straight-line from the postcode centre",
        "straight line from the postcode centre",
        "as the crow flies from the middle of the postcode",
    ])(
        "shows no method line on any place when every place is measured to the postcode centre (%s)",
        (words) => {
            const view = viewOf(withMethods(words));
            expect(view.places.length).toBeGreaterThan(0);
            expect(view.places.every((place) => place.method === null)).toBe(true);
            expect(view.otherDistanceMethods).toEqual([]);
        },
    );

    it("shows the method line on a nearest-edge park whatever its words", () => {
        const answer = withMethods("straight line from the postcode centre");
        const park = answer.records.find((r) => r.id === "NB1-4XY-AREA-AMENITY-2");
        Object.assign(park?.value as Record<string, unknown>, {
            distanceMethod: "straight-line from the postcode centre to the park's edge",
            measuredTo: "nearest-edge",
        });
        const view = viewOf(answer);
        expect(view.places.filter((place) => place.method !== null).map((p) => p.recordId)).toEqual(
            ["NB1-4XY-AREA-AMENITY-2"],
        );
        expect(view.otherDistanceMethods).toEqual([
            "straight-line from the postcode centre to the park's edge",
        ]);
    });
});

describe("resultView: a not-covered topic (FE-38)", () => {
    const view = () =>
        resultView(radonNotCovered(found("NB7 1RR")), registry, {
            sample: true,
            placeName: "Northbridge Fells (synthetic)",
        });

    it("reads Not covered for this area in its row, never a clean or empty line (rule 7)", () => {
        const radon = row(view(), "radon");
        expect(radon.outcome).toBe("not-covered");
        expect(radon.lines).toEqual(["Not covered for this area"]);
    });

    it("is left out of the Not known topics", () => {
        const notKnown = view()
            .topics.filter((topic) => topic.outcome === "not-known")
            .map((topic) => topic.key);
        expect(notKnown).toEqual(["flood", "transport-connectivity"]);
    });
});
