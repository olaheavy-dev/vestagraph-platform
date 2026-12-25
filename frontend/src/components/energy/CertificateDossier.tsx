"use client";

import type { ReactNode } from "react";
import { OutboundLink } from "@/components/area/OutboundLink";
import type { Rating } from "@/lib/fixtures/types/generated-energy-certificate-result";
import {
    costRange,
    GOV_UK_SEARCH,
    bracketed,
    isMissing,
    labelled,
    longDate,
    NOT_ON_CERTIFICATE,
    partName,
    pounds,
    words,
    type ShownCertificate,
} from "@/lib/energy/view";
import { RatingScale } from "./RatingScale";

// The shown certificate (ENERGY-10 to ENERGY-19, ENERGY-22 to ENERGY-27, ENERGY-36, ENERGY-45), in the Building Performance Dossier
// design (docs/reviews/2026-12-12-energy-certificate-review.md). Every fact is quoted from energy-certificate-result.json: nothing is
// added up, compared or ranked (ENERGY-15, ENERGY-18), and no word of ours judges the home, its rating or an improvement (ENERGY-42).

/** A fact the certificate does not hold, in the dashed gap style (rule 7). The words sit in one inner span: the box is a flex box, which
 * would drop the space after "Property type:" between two flex items. */
function Gap({ label }: { label?: string }) {
    return (
        <span className="epc-gap">
            <span>
                {label === undefined ? NOT_ON_CERTIFICATE : labelled(label, NOT_ON_CERTIFICATE)}
            </span>
        </span>
    );
}

/** A metadata pill; its words sit in one inner span, so the flex box keeps their spaces ("Flat (Mid-Terrace)"). */
function Pill({ children }: { children: ReactNode }) {
    return (
        <li className="epc-pill">
            <span>{children}</span>
        </li>
    );
}

function MetaStrip({
    certificate,
    focusFirst,
}: {
    certificate: ShownCertificate;
    focusFirst: boolean;
}) {
    const { propertyType, builtForm, totalFloorAreaSquareMetres: area } = certificate;
    const bothWords = !isMissing(propertyType) && !isMissing(builtForm);
    return (
        <div className="epc-meta">
            <div className="epc-meta-facts">
                <p
                    className="epc-sample"
                    tabIndex={focusFirst ? -1 : undefined}
                    data-epc-focus={focusFirst ? "" : undefined}
                >
                    <span className="epc-sample-chip">Sample data</span>
                    <span id="epc-sample-note">
                        This certificate is a made-up example while the register is not connected.
                    </span>
                </p>
                <ul role="list" className="epc-pills" aria-label="About the certificate">
                    {bothWords ? (
                        <Pill>
                            <strong>{propertyType}</strong>
                            {bracketed(builtForm)}
                        </Pill>
                    ) : (
                        <>
                            <Pill>
                                {isMissing(propertyType) ? (
                                    <Gap label="Property type" />
                                ) : (
                                    <strong>{propertyType}</strong>
                                )}
                            </Pill>
                            <Pill>
                                {isMissing(builtForm) ? <Gap label="Built form" /> : builtForm}
                            </Pill>
                        </>
                    )}
                    <Pill>{isMissing(area) ? <Gap label="Floor area" /> : `${area} m²`}</Pill>
                    <Pill>Inspected {longDate(certificate.inspectionDate)}</Pill>
                    {certificate.validUntil === undefined ? (
                        <Pill>Registered {longDate(certificate.registrationDate)}</Pill>
                    ) : (
                        <Pill>Valid until {longDate(certificate.validUntil)}</Pill>
                    )}
                </ul>
            </div>
            <div className="epc-meta-actions">
                <button type="button" className="epc-print" onClick={() => window.print()}>
                    <svg
                        aria-hidden="true"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
                        <path d="M7 14h10v7H7z" />
                    </svg>
                    Print or save as PDF
                </button>
                <OutboundLink href={GOV_UK_SEARCH} className="epc-link">
                    EPC register ↗
                </OutboundLink>
            </div>
        </div>
    );
}

/** Whether the certificate has a notice above its rating (older than 10 years, replaced or cancelled). */
function hasNotice(certificate: ShownCertificate): boolean {
    return (
        certificate.statusLine !== undefined ||
        (certificate.moreThanTenYearsOld === true && certificate.validUntil !== undefined)
    );
}

/**
 * The notice above the rating for an older, replaced or cancelled certificate (ENERGY-22, ENERGY-25, ENERGY-27): the date or the register's
 * own words, nothing more. It takes the focus (ENERGY-50), so it names the sample note above it as its description: a screen reader still
 * hears that the certificate is made up (ENERGY-13).
 */
function Notice({ certificate }: { certificate: ShownCertificate }) {
    const { statusLine, moreThanTenYearsOld, validUntil } = certificate;
    if (statusLine !== undefined) {
        return (
            <div
                className="epc-notice"
                role="status"
                tabIndex={-1}
                data-epc-focus=""
                aria-describedby="epc-sample-note"
            >
                <p>{statusLine.text}</p>
                {statusLine.status === "superseded" ? (
                    <p>
                        Look for the newer certificate on GOV.UK.{" "}
                        <OutboundLink href={GOV_UK_SEARCH} className="epc-link">
                            Find an energy certificate (gov.uk) ↗
                        </OutboundLink>
                    </p>
                ) : null}
            </div>
        );
    }
    if (moreThanTenYearsOld === true && validUntil !== undefined) {
        return (
            <div
                className="epc-notice"
                role="status"
                tabIndex={-1}
                data-epc-focus=""
                aria-describedby="epc-sample-note"
            >
                <p>
                    This certificate is more than 10 years old. Valid until {longDate(validUntil)}.
                </p>
            </div>
        );
    }
    return null;
}

function Band({ rating }: { rating: Rating }) {
    if (isMissing(rating)) return <Gap />;
    return (
        <span className="epc-headline-value">
            <span className={`epc-band epc-band-${rating.band.toLowerCase()}`}>{rating.band}</span>
            <span className="epc-score">{rating.score}</span>
        </span>
    );
}

function EnergyRating({ certificate }: { certificate: ShownCertificate }) {
    return (
        <section className="epc-card" aria-labelledby="epc-rating">
            <h2 id="epc-rating" className="epc-h2">
                Energy rating
            </h2>
            <div className="epc-headline">
                <p className="epc-headline-part">
                    <span className="epc-headline-label">Current</span>
                    <Band rating={certificate.currentRating} />
                </p>
                <span className="epc-arrow" aria-hidden="true">
                    →
                </span>
                <p className="epc-headline-part">
                    <span className="epc-headline-label">Potential</span>
                    <Band rating={certificate.potentialRating} />
                </p>
            </div>
            <RatingScale
                current={certificate.currentRating}
                potential={certificate.potentialRating}
            />
        </section>
    );
}

const COST_ROWS = [
    ["heating", "Heating"],
    ["hotWater", "Hot water"],
    ["lighting", "Lighting"],
] as const;

function RunningCosts({ certificate }: { certificate: ShownCertificate }) {
    const { costs } = certificate;
    return (
        <section className="epc-card" aria-labelledby="epc-costs">
            <h2 id="epc-costs" className="epc-h2">
                Running costs (the certificate’s estimates, not your bills)
            </h2>
            {isMissing(costs) ? (
                <Gap />
            ) : (
                <>
                    {/* The table scrolls inside its own box when it is wider than the screen (320 px with large text, #682). The box
                        is focusable and named so a keyboard user can scroll it (WCAG 2.2 2.1.1). Its own name, not the section's
                        heading, so the page has no two regions with the same name. */}
                    <div
                        className="epc-ledger-scroll"
                        tabIndex={0}
                        role="region"
                        aria-label="Running costs table"
                    >
                        <table className="epc-ledger">
                            <thead>
                                <tr>
                                    <th scope="col">Item</th>
                                    <th scope="col">
                                        Current{" "}
                                        <span role="img" aria-label="then">
                                            →
                                        </span>{" "}
                                        Potential
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {COST_ROWS.map(([key, label]) => (
                                    <tr key={key}>
                                        <th scope="row">{label}</th>
                                        <td>
                                            <span className="epc-money">
                                                {pounds(costs[key].currentPence)}
                                                <span
                                                    className="epc-arrow-small"
                                                    role="img"
                                                    aria-label="then"
                                                >
                                                    {" "}
                                                    →{" "}
                                                </span>
                                                {pounds(costs[key].potentialPence)}
                                            </span>
                                            <span className="epc-per-year">a year</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <p className="epc-small">
                        These are the certificate’s own modelled estimates based on standard
                        occupancy, not your household’s actual bills. No total is added.
                    </p>
                </>
            )}
        </section>
    );
}

function Stars({ count }: { count: number }) {
    return (
        <span className="epc-stars">
            <span className="epc-star-icons" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                    <svg
                        key={n}
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        data-filled={n <= count ? "" : undefined}
                    >
                        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" />
                    </svg>
                ))}
            </span>
            <span className="epc-star-text">{count} of 5 stars</span>
        </span>
    );
}

function Parts({ certificate }: { certificate: ShownCertificate }) {
    const { parts } = certificate;
    return (
        <section className="epc-section" aria-labelledby="epc-parts">
            <h2 id="epc-parts" className="epc-h2">
                The home, part by part
            </h2>
            {isMissing(parts) ? (
                <Gap />
            ) : (
                <ul role="list" className="epc-parts">
                    {parts.map((part, index) => (
                        <li key={`${part.part}-${index}`} className="epc-part">
                            <h3 className="epc-h3">{partName(part.part)}</h3>
                            <p>{part.description}</p>
                            <Stars count={part.stars} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function Improvements({ certificate }: { certificate: ShownCertificate }) {
    const { improvements } = certificate;
    return (
        <section className="epc-section" aria-labelledby="epc-improvements">
            <h2 id="epc-improvements" className="epc-h2">
                Suggested improvements (the certificate’s, in its order)
            </h2>
            {isMissing(improvements) ? (
                <Gap />
            ) : (
                <>
                    <p className="epc-section-note">
                        Estimates from the certificate, not quotes and not your bills.
                    </p>
                    <ol role="list" className="epc-improvements">
                        {[...improvements]
                            .sort((a, b) => a.sequence - b.sequence)
                            .map((item) => (
                                <li key={item.sequence} className="epc-improvement">
                                    <span className="epc-seq" aria-hidden="true">
                                        {item.sequence}
                                    </span>
                                    <span className="epc-improvement-name">
                                        {words(item.description)}
                                    </span>
                                    <span className="epc-figure">
                                        <span className="epc-figure-label">Indicative cost</span>
                                        <span className="epc-money">
                                            {costRange(item.indicativeCost)}
                                        </span>
                                    </span>
                                    <span className="epc-figure">
                                        <span className="epc-figure-label">Typical saving</span>
                                        <span className="epc-money">
                                            {pounds(item.typicalSavingPence)} a year
                                        </span>
                                    </span>
                                </li>
                            ))}
                    </ol>
                </>
            )}
        </section>
    );
}

export function CertificateDossier({ certificate }: { certificate: ShownCertificate }) {
    return (
        <div className="epc-dossier" data-epc-result="shown">
            {/* The notice, when there is one, takes the focus; otherwise the sample note does (ENERGY-50). */}
            <MetaStrip certificate={certificate} focusFirst={!hasNotice(certificate)} />
            <Notice certificate={certificate} />
            <div className="epc-top">
                <EnergyRating certificate={certificate} />
                <RunningCosts certificate={certificate} />
            </div>
            <Parts certificate={certificate} />
            <Improvements certificate={certificate} />
        </div>
    );
}
