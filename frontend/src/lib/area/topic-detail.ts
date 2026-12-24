import { councilRentLine } from "./council-rent";
import {
    compareMetres,
    formatMoney,
    formatPence,
    groupDigits,
    levelLine,
    monthYear,
    NOT_KNOWN,
    tidy,
} from "./format";
import { sourceStamp, type SourceStamp } from "./sources";
import {
    crimeNotes,
    isFact,
    kindLabelOf,
    namedRecords,
    valuesOf,
    type Distance,
} from "./summaries";
import type { AreaRecord, Found, TopicRegistry } from "./types";
import {
    recordsFor,
    staleNotesOf,
    type CouncilRef,
    type GapLine,
    type Link,
    type ResultView,
} from "./view";

// One topic's detail (B3): what a sheet or panel draws, built from the answer, the result view and the topic registry by tested pure
// functions. Every figure is quoted from a record or an engine-made distance or count; nothing is calculated here (rule 2), and a value a
// record does not hold reads "Not known" (rule 7). Order of the parts (B29, without the map): title and headline, facts with the area
// each covers, gaps, What to do next, Explain this, source stamps.

/** What the Report a problem slot (C2) needs to know about a fact or a gap. */
export type FactContext = {
    /**
     * Vestagraph's own record id (it holds the postcode), for the client's lookup only. It is never sent in a report: REPORT-21 stores the
     * source's own public identifier for a place, which no sample record carries yet (#349).
     */
    recordId: string;
    topicKey: string;
    recordTopic: AreaRecord["topic"];
    status: AreaRecord["status"];
    source: SourceStamp;
    council: CouncilRef | null;
    /** The words and figures the fact or gap showed, so the server can check a report against what it served (REPORT-31). */
    shown: string[];
};
export type FactRow = { label: string; value: string; hint?: string };
export type FactView = {
    context: FactContext;
    /** The fact's heading, or null for a fact drawn under another (a school's inspection and admissions). */
    title: string | null;
    lines: string[];
    rows: FactRow[];
    /** The area the fact covers (DA-14), or null when we have no words for it. */
    level: string | null;
    /** The record's own limit, shown under the fact only where the specifications say so (radon, broadband, school admissions). */
    limit: string | null;
    stamp: SourceStamp;
    /** The record this fact is drawn under, or null. */
    parentId: string | null;
};
export type DetailGap = GapLine & { context: FactContext };
export type TopicDetailView = {
    key: string;
    name: string;
    headline: string[];
    facts: FactView[];
    gaps: DetailGap[];
    /** Fixed sentences the topic's facts need beside them (the specifications' own words, or listed for the copy review). */
    notes: string[];
    /** Links drawn under their own heading before the facts (Flood: the warnings link, as the board orders it). */
    leadLinks: { heading: string; links: Link[] } | null;
    links: Link[];
    whatToDoNext: { asks: string[]; checks: string[] };
    /** The reviewed explanation, or null while none exists (TOPIC-24: "Explanation not yet available"). */
    explainThis: string | null;
    stamps: SourceStamp[];
};

type Values = { [field: string]: unknown };

const text = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() !== "" ? tidy(value) : undefined;
const count = (value: unknown): string | undefined =>
    typeof value === "number" && Number.isFinite(value)
        ? Number.isInteger(value)
            ? groupDigits(String(value))
            : String(value)
        : text(value);
const orNotKnown = (value: string | undefined): string => value ?? NOT_KNOWN;
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
const list = (value: unknown): Values[] =>
    Array.isArray(value)
        ? (value.filter((entry) => typeof entry === "object" && entry !== null) as Values[])
        : [];

/** A year or an edition: a number is shown as it is, never with a thousands comma. */
const figure = (value: unknown): string | undefined =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : text(value);

// The police's own crime categories: the `url` id and its `name`, from https://data.police.uk/api/crime-categories (read 6 Dec 2026).
const CRIME_CATEGORIES: { [id: string]: string } = {
    "all-crime": "All crime",
    "anti-social-behaviour": "Anti-social behaviour",
    "bicycle-theft": "Bicycle theft",
    burglary: "Burglary",
    "criminal-damage-arson": "Criminal damage and arson",
    drugs: "Drugs",
    "other-theft": "Other theft",
    "possession-of-weapons": "Possession of weapons",
    "public-order": "Public order",
    robbery: "Robbery",
    shoplifting: "Shoplifting",
    "theft-from-the-person": "Theft from the person",
    "vehicle-crime": "Vehicle crime",
    "violent-crime": "Violence and sexual offences",
    "other-crime": "Other crime",
};
/** A category's name as the police list it; an id that is not on the list is shown made readable ("new-kind" as "New kind"). */
const categoryName = (category: string): string =>
    CRIME_CATEGORIES[category] ?? capital(category.replace(/-/g, " "));

/** Fixed sentences beside a topic's facts, shown only where the topic has a fact (agent's call, copy-review items 17 and 18). */
const NOTES: { [topicKey: string]: string[] } = {
    "green-space": [
        "The Accessible Greenspace Standard is a voluntary standard, not a judgement.",
        "The figure is for the neighbourhood around this postcode, not this street or home.",
    ],
    "council-tax-by-band": [
        "The charges may include parish charges, so a home's bill can be higher or lower.",
    ],
};

// OpenStreetMap is volunteer-mapped, so a topic that lists amenity places carries their records' own limit once (7D; design Goal 4's
// "not complete" line): the health places' "does not establish that the place is open, complete, or accepting new ... patients", a
// place of worship's "... or that the list of places is complete". Quoted from the records shown, never typed; each line once per topic.

/** The amenity places' own limit lines, each once, quoted from the records shown. */
function placeLimits(facts: AreaRecord[]): string[] {
    const lines = facts
        .filter((record) => record.topic === "amenity")
        .map((record) => record.doesNotEstablish)
        .filter((line) => line.trim() !== "");
    return [...new Set(lines)];
}

const DEPRIVATION_DECILE_HINT = "Decile 1 is the most deprived tenth of neighbourhoods in England";
const DEPRIVATION_RANK_HINT = "Rank 1 is the most deprived";

/** The detail of one shown topic of a found answer. Throws for a key that is not a shown topic (a programming error, not a state). */
export function topicDetail(
    key: string,
    answer: Found,
    view: ResultView,
    registry: TopicRegistry,
): TopicDetailView {
    const topic = registry.topics.find((entry) => entry.key === key && entry.kind !== "route-only");
    const row = view.topics.find((entry) => entry.key === key);
    if (!topic || !row) throw new Error(`"${key}" is not a shown topic`);

    const distances = new Map<string, Distance>(
        answer.result.distances.map((distance) => [distance.recordId, distance]),
    );
    const places = new Map(view.places.map((place) => [place.recordId, place]));
    const named = namedRecords(answer.records);
    const own = recordsFor(topic, named);
    const facts = own.filter(isFact);
    const used = new Set<string>();

    const context = (record: AreaRecord, shown: string[] = []): FactContext => ({
        recordId: record.id,
        topicKey: key,
        recordTopic: record.topic,
        status: record.status,
        source: sourceStamp(record),
        council: view.council,
        shown,
    });
    const base = (record: AreaRecord, over: Partial<FactView> = {}): FactView => {
        const fact: FactView = {
            context: context(record),
            title: tidy(record.label),
            lines: [],
            rows: [],
            level: levelLine(record.level),
            limit: null,
            stamp: sourceStamp(record),
            parentId: null,
            ...over,
        };
        fact.context.shown = [...fact.lines, ...fact.rows.map((row) => row.value)];
        return fact;
    };
    const nested = (record: AreaRecord, parent: AreaRecord | undefined, over: Partial<FactView>) =>
        base(record, {
            title: parent ? null : tidy(record.label),
            level: parent ? null : levelLine(record.level),
            parentId: parent?.id ?? null,
            ...over,
        });
    const nearestFirst = (a: AreaRecord, b: AreaRecord): number => {
        const [x, y] = [distances.get(a.id), distances.get(b.id)];
        if (x && y) return compareMetres(x.metres, y.metres);
        return x ? -1 : y ? 1 : 0;
    };
    const placeLine = (record: AreaRecord): string => {
        const place = places.get(record.id);
        return place ? `${place.kind} · ${place.display} · ${place.walking}` : NOT_KNOWN;
    };

    function departuresFor(stop: AreaRecord, from: AreaRecord[]): FactView[] {
        const hours = answer.result.busesPerHour;
        return from
            .filter((record) => valuesOf(record).stopItemId === stop.id)
            .map((record) => {
                const values = valuesOf(record);
                used.add(record.id);
                const at = (hour: 8 | 12): string => {
                    const found = hours.find(
                        (entry) =>
                            entry.stopItemId === stop.id &&
                            entry.routeNumber === values.routeNumber &&
                            entry.destination === values.destination &&
                            entry.hour === hour,
                    );
                    return found ? String(found.count) : NOT_KNOWN;
                };
                return nested(record, stop, {
                    title: `Route ${orNotKnown(text(values.routeNumber))} to ${orNotKnown(text(values.destination))}`,
                    lines: [`${at(8)} an hour at 8am, ${at(12)} at midday`],
                });
            });
    }

    function schoolFacts(schools: AreaRecord[]): FactView[] {
        const inspections = facts.filter((record) => record.topic === "school-inspection");
        const demands = facts.filter((record) => record.topic === "school-demand");
        return [...schools].sort(nearestFirst).flatMap((school) => {
            const values = valuesOf(school);
            const name = tidy(text(values.name) ?? school.label);
            const own: FactView[] = [
                base(school, {
                    title: name,
                    // A real record's kind line already says its phase and type (6C), so the type is not said twice or as a raw code.
                    lines: [
                        placeLine(school),
                        ...(kindLabelOf(school) === null
                            ? [capital(orNotKnown(text(values.schoolType)))]
                            : []),
                    ],
                }),
            ];
            for (const record of inspections) {
                const found = valuesOf(record);
                if (found.schoolItemId !== school.id && text(found.schoolName) !== name) continue;
                used.add(record.id);
                own.push(inspectionFact(record, school));
            }
            for (const record of demands) {
                if (text(valuesOf(record).schoolName) !== name) continue;
                used.add(record.id);
                own.push(demandFact(record, school));
            }
            used.add(school.id);
            return own;
        });
    }

    function inspectionFact(record: AreaRecord, parent?: AreaRecord): FactView {
        const values = valuesOf(record);
        const date = text(values.inspectionDate);
        return nested(record, parent, {
            lines: [
                `Inspected ${date ? monthYear(date) : NOT_KNOWN} · ${orNotKnown(text(values.framework))}`,
            ],
            rows: list(values.outcomes).map((outcome) => ({
                label: orNotKnown(text(outcome.area)),
                value: orNotKnown(text(outcome.judgement)),
            })),
        });
    }

    function demandFact(record: AreaRecord, parent?: AreaRecord): FactView {
        const values = valuesOf(record);
        return nested(record, parent, {
            lines: [
                `Admissions ${orNotKnown(text(values.admissionYear))}: ${orNotKnown(count(values.applications))} applications, ${orNotKnown(count(values.placesOffered))} places offered, ${orNotKnown(count(values.publishedPlaceNumber))} places published`,
            ],
            limit: record.doesNotEstablish,
        });
    }

    function crimeFacts(records: AreaRecord[]): FactView[] {
        const monthOf = (record: AreaRecord) => text(valuesOf(record).month);
        const sorted = [...records].sort((a, b) =>
            (monthOf(a) ?? "9999-99").localeCompare(monthOf(b) ?? "9999-99"),
        );
        const months = sorted.map((record) => {
            const month = monthOf(record);
            return base(record, {
                title: month ? monthYear(month) : NOT_KNOWN,
                // DA-42: the record's own note, drawn with the count it qualifies (and so part of the fact's `shown`).
                lines: crimeNotes([record]),
                rows: list(valuesOf(record).counts).map((entry) => {
                    const category = text(entry.category);
                    return {
                        label: category ? categoryName(category) : NOT_KNOWN,
                        value: orNotKnown(count(entry.count)),
                    };
                }),
            });
        });
        const teams = sorted.flatMap((record) => {
            const team = valuesOf(record).neighbourhoodTeam;
            if (typeof team !== "object" || team === null) return [];
            const { name, force } = team as Values;
            const words = [text(name), text(force)].filter((word) => word !== undefined);
            return [
                base(record, {
                    title: "Neighbourhood policing",
                    lines: [words.length > 0 ? words.join(", ") : NOT_KNOWN],
                    level: null,
                }),
            ];
        });
        return [...months, ...teams];
    }

    function factsOf(recordTopic: AreaRecord["topic"]): FactView[] {
        const group = facts.filter((record) => record.topic === recordTopic);
        switch (recordTopic) {
            case "transport-stop":
                return [...group].sort(nearestFirst).flatMap((stop) => [
                    base(stop, {
                        title: tidy(text(valuesOf(stop).stopName) ?? stop.label),
                        lines: [placeLine(stop)],
                    }),
                    ...departuresFor(
                        stop,
                        facts.filter((record) => record.topic === "bus-departures"),
                    ),
                ]);
            case "bus-departures":
                return group
                    .filter((record) => !used.has(record.id))
                    .map((record) =>
                        nested(record, undefined, {
                            lines: [tidy(record.label)],
                        }),
                    );
            case "school":
                return schoolFacts(group);
            case "school-inspection":
                return group.filter((record) => !used.has(record.id)).map((r) => inspectionFact(r));
            case "school-demand":
                return group.filter((record) => !used.has(record.id)).map((r) => demandFact(r));
            case "amenity":
                return [...group].sort(nearestFirst).map((record) => {
                    // A park measured to its nearest edge says so, quoted from its record (DA-51, 7D).
                    const method = places.get(record.id)?.method ?? null;
                    return base(record, {
                        title: tidy(text(valuesOf(record).name) ?? record.label),
                        lines: [
                            placeLine(record),
                            ...(method === null ? [] : [`Measured ${method}`]),
                        ],
                    });
                });
            case "crime":
                return crimeFacts(group);
            case "sold-price":
                return [...group]
                    .sort((a, b) =>
                        (text(valuesOf(b).saleDate) ?? "").localeCompare(
                            text(valuesOf(a).saleDate) ?? "",
                        ),
                    )
                    .map((record) => {
                        const values = valuesOf(record);
                        const pence = values.pricePence;
                        const date = text(values.saleDate);
                        const tenure = text(values.tenure);
                        const home = [
                            tenure ? capital(tenure) : undefined,
                            text(values.propertyType),
                        ]
                            .filter((word) => word !== undefined)
                            .join(" ");
                        const distance = distances.get(record.id)?.display;
                        return base(record, {
                            title: tidy(text(values.addressText) ?? record.label),
                            lines: [
                                `${typeof pence === "number" ? formatPence(pence) : NOT_KNOWN} · ${home || NOT_KNOWN} · ${date ? monthYear(date) : NOT_KNOWN}`,
                                ...(distance ? [distance] : []),
                            ],
                            level: levelLine(record.level, "Sales"),
                        });
                    });
            case "planning":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const status = text(values.applicationStatus);
                    const received = text(values.receivedDate);
                    const distance = distances.get(record.id)?.display;
                    return base(record, {
                        title: orNotKnown(text(values.description)),
                        lines: [
                            [
                                orNotKnown(text(values.reference)),
                                status ? capital(status) : NOT_KNOWN,
                                `received ${received ? monthYear(received) : NOT_KNOWN}`,
                                distance ?? NOT_KNOWN,
                            ].join(" · "),
                        ],
                        level: levelLine(record.level, "Applications"),
                    });
                });
            case "flood-risk-postcode":
                return group.map((record) => {
                    const values = valuesOf(record);
                    return base(record, {
                        title: "Properties by flood likelihood",
                        lines: [orNotKnown(text(values.source))],
                        rows: list(values.counts).map((entry) => {
                            const category = text(entry.category);
                            const type = text(entry.propertyType);
                            return {
                                label: category ? `${category} likelihood` : NOT_KNOWN,
                                ...(type ? { hint: `${capital(type)} properties` } : {}),
                                value: orNotKnown(count(entry.properties)),
                            };
                        }),
                    });
                });
            case "deprivation-rank":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const [decile, rank, total] = [
                        count(values.decile),
                        count(values.rank),
                        count(values.ofAreas),
                    ];
                    const domain = text(values.domain);
                    return base(record, {
                        rows: [
                            {
                                label: `${domain ? `${capital(domain)} deprivation` : "Deprivation"} decile`,
                                hint: DEPRIVATION_DECILE_HINT,
                                value: decile ? `${decile} of 10` : NOT_KNOWN,
                            },
                            {
                                label: "Rank among neighbourhoods in England",
                                hint: DEPRIVATION_RANK_HINT,
                                value: rank && total ? `${rank} of ${total}` : NOT_KNOWN,
                            },
                            { label: "Edition", value: orNotKnown(text(values.edition)) },
                        ],
                    });
                });
            case "transport-connectivity":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const decile = count(values.decile);
                    const score = text(values.score) ?? figure(values.score);
                    // The published score as published (0 to 100); a record that holds only a decile shows the decile.
                    const position =
                        score !== undefined || decile === undefined
                            ? {
                                  label: "Score",
                                  value: score ? `${score} on a scale of 0 to 100` : NOT_KNOWN,
                              }
                            : { label: "Decile", value: `${decile} of 10` };
                    return base(record, {
                        rows: [
                            { label: "Measure", value: orNotKnown(text(values.measure)) },
                            position,
                            { label: "Edition", value: orNotKnown(text(values.edition)) },
                        ],
                    });
                });
            case "green-space":
                return group.map((record) => {
                    const values = valuesOf(record);
                    return base(record, {
                        rows: [
                            { label: "Standard", value: orNotKnown(text(values.standardName)) },
                            {
                                label: "Published figure",
                                value: orNotKnown(text(values.publishedFigure)),
                            },
                            { label: "Edition", value: orNotKnown(text(values.edition)) },
                        ],
                    });
                });
            case "council-tax":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const bands = list(values.bands);
                    return base(record, {
                        lines: [
                            orNotKnown(text(values.authorityName)),
                            `Tax year ${orNotKnown(text(values.taxYear))}`,
                        ],
                        rows:
                            bands.length > 0
                                ? bands.map((band) => {
                                      const charge = text(band.annualCharge);
                                      return {
                                          label: `Band ${orNotKnown(text(band.band))}`,
                                          value: charge ? formatMoney(charge) : NOT_KNOWN,
                                      };
                                  })
                                : [{ label: "Charges by band", value: NOT_KNOWN }],
                    });
                });
            case "affordability":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const ratio = text(values.ratio);
                    return base(record, {
                        rows: [
                            {
                                label: "Median house price to median earnings",
                                value: ratio ? `${ratio} times` : NOT_KNOWN,
                            },
                            { label: "Year", value: orNotKnown(figure(values.year)) },
                        ],
                    });
                });
            case "broadband-coverage":
                return group.map((record) => {
                    const values = valuesOf(record);
                    const percent = text(values.gigabitCapablePercent);
                    const premises = text(values.premises);
                    const snapshot = text(values.snapshot);
                    return base(record, {
                        rows: [
                            {
                                label: "Premises with gigabit-capable broadband available",
                                value: percent ? `${percent}%` : NOT_KNOWN,
                            },
                            {
                                label: "Premises counted",
                                value: premises ? capital(premises) : NOT_KNOWN,
                            },
                            {
                                label: "Snapshot",
                                value: snapshot ? monthYear(snapshot) : NOT_KNOWN,
                            },
                        ],
                        limit: record.doesNotEstablish,
                    });
                });
            case "radon":
                return group.map((record) => {
                    const values = valuesOf(record);
                    return base(record, {
                        rows: [
                            {
                                label: "Radon potential",
                                value: orNotKnown(text(values.classLabel)),
                            },
                            { label: "Edition", value: orNotKnown(text(values.edition)) },
                        ],
                        limit: record.doesNotEstablish,
                    });
                });
            case "council-rent":
                // The figure is in the answer's rent caption, not in the record (which holds only the council code): quoted, never
                // typed or worked out (TOPIC-33). A caption with no council or no figure draws no fact; the record's own gap row says so.
                return group.flatMap((record) => {
                    const line = councilRentLine(answer.result.councilRent, isFact(record));
                    return line === null
                        ? []
                        : [base(record, { lines: [line], limit: record.doesNotEstablish })];
                });
            default:
                return [];
        }
    }

    const factViews = topic.recordTopics.flatMap((recordTopic) =>
        factsOf(recordTopic as AreaRecord["topic"]),
    );
    const gaps = view.gaps
        .filter((gap) => gap.topicKey === key)
        .flatMap((gap) => {
            const record = named.find((entry) => entry.id === gap.recordId);
            return record
                ? [
                      {
                          ...gap,
                          context: context(record, [
                              gap.label,
                              ...(gap.reassurance ? [gap.reassurance] : []),
                          ]),
                      },
                  ]
                : [];
        });
    const leadLinks =
        key === "flood" && row.links.length > 0
            ? { heading: "Flood warnings", links: row.links }
            : null;
    const links: Link[] = [];
    for (const link of [
        ...(leadLinks ? [] : row.links),
        ...row.checkThis.map((item) => item.link),
    ]) {
        if (!links.some((entry) => entry.url === link.url)) links.push(link);
    }
    return {
        key,
        name: topic.name,
        headline: row.lines,
        facts: factViews,
        gaps,
        notes: [
            ...(factViews.length > 0 ? [...(NOTES[key] ?? []), ...placeLimits(facts)] : []),
            // DA-54: a late place source's one stale line, also where its only record is a "none found" gap.
            ...staleNotesOf(own),
        ],
        leadLinks,
        links,
        whatToDoNext: {
            asks: view.glance.questions
                .filter((question) => question.topicKey === key)
                .map((question) => question.text),
            checks: [...(topic.checkInPerson ?? [])],
        },
        explainThis: null,
        stamps: row.stamps,
    };
}
