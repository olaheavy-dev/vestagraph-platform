import { act, fireEvent, render, screen, within } from "@testing-library/react";
import resultJson from "@/lib/generated/energy-certificate-result.json";
import type { GeneratedEnergyCertificateResult } from "@/lib/fixtures/types/generated-energy-certificate-result";
import { FORMAT_ERROR } from "@/lib/energy/number";
import type { LookupState } from "@/lib/energy/state";
import type { ShownCertificate } from "@/lib/energy/view";
import { EnergyLookup } from "./EnergyLookup";

const RESULT = resultJson as unknown as GeneratedEnergyCertificateResult;
const sample = (last: string) =>
    RESULT.certificates.find((c) => c.number === `0000-0000-0000-0000-${last}`) as ShownCertificate;

function setup(answer: (typed: string) => LookupState) {
    const action = vi.fn(async (_previous: LookupState, form: FormData) =>
        answer(String(form.get("number"))),
    );
    render(<EnergyLookup action={action} />);
    const field = screen.getByLabelText("Certificate number");
    async function search(typed: string) {
        fireEvent.change(field, { target: { value: typed } });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Search" }));
        });
    }
    return { action, field, search };
}

const shown =
    (last: string) =>
    (typed: string): LookupState => ({
        kind: "shown",
        certificate: sample(last),
        sample: true,
        typed,
    });

describe("EnergyLookup", () => {
    it("ENERGY-02, ENERGY-03, ENERGY-56: the empty page asks for the number, shows no result and says where the number is", () => {
        setup(shown("0001"));
        expect(
            screen.getByRole("heading", { level: 1, name: "Check an energy certificate" }),
        ).toBeVisible();
        const field = screen.getByLabelText("Certificate number");
        expect(field).toHaveAttribute("autocomplete", "off");
        expect(field).toHaveAttribute("data-private");
        expect(field.closest("form")).toHaveAttribute("method", "post");
        expect(screen.getByRole("button", { name: "Search" })).toBeVisible();
        expect(
            screen.getByText(
                /The number is on the certificate\. If you don’t have it, you can find it on GOV\.UK\./,
            ),
        ).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Find an energy certificate (gov.uk) ↗" }),
        ).toHaveAttribute("href", "https://www.gov.uk/find-energy-certificate");
        expect(screen.getByRole("heading", { name: "What a lookup shows" })).toBeVisible();
        expect(screen.queryByRole("heading", { name: "Energy rating" })).toBeNull();
        expect(screen.queryByText(/£/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Print or save as PDF" })).toBeNull();
    });

    it.each(["1234567890123456789", "123456789012345678901", "0000-0000-0000-0000-000A"])(
        "ENERGY-05 to ENERGY-08: %s is rejected before any lookup, keeps the text and the focus, and is announced",
        async (typed) => {
            const { action, field, search } = setup(shown("0001"));
            await search(typed);
            expect(action).not.toHaveBeenCalled();
            const error = screen.getByText(FORMAT_ERROR);
            expect(error.closest("[aria-live]")).not.toBeNull();
            expect(
                error.querySelector("svg") ?? error.parentElement?.querySelector("svg"),
            ).not.toBeNull();
            expect(field).toHaveValue(typed);
            expect(field).toHaveFocus();
            expect(field).toHaveAttribute("aria-invalid", "true");
        },
    );

    it("ENERGY-04: spaces in place of dashes are accepted and the certificate is shown", async () => {
        const { action, search } = setup(shown("0001"));
        await search("0000 0000 0000 0000 0001");
        expect(action).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(FORMAT_ERROR)).toBeNull();
        expect(await screen.findByRole("heading", { name: "Energy rating" })).toBeVisible();
        expect(screen.getByLabelText("Certificate number")).toHaveValue("0000 0000 0000 0000 0001");
    });

    it("ENERGY-11 to ENERGY-19, ENERGY-45: sample 0001 is shown, quoted, with no total and no verdict word", async () => {
        const { search } = setup(shown("0001"));
        await search("0000-0000-0000-0000-0001");
        const c = sample("0001");
        expect(screen.getByText("Sample data")).toBeVisible();
        expect(screen.getByText(/made-up example/)).toBeVisible();
        // Ratings: band and score of currentRating and potentialRating (E 50 and C 72 in the file).
        const rating = screen.getByRole("region", { name: "Energy rating" });
        expect(rating).toHaveTextContent(/Current\s*E\s*50.*Potential\s*C\s*72/);
        // Dates and facts: 4 April 2025 and 4 April 2035 are the file's 2025-04-04 and 2035-04-04 written out by hand.
        expect(screen.getByText("Inspected 4 April 2025")).toBeVisible();
        expect(screen.getByText("Valid until 4 April 2035")).toBeVisible();
        expect(screen.getByText("55 m²")).toBeVisible();
        const typePill = screen.getByText("Flat").closest("li")!;
        expect(typePill).toHaveTextContent(/^Flat \(Mid-Terrace\)$/);
        expect(typePill.children).toHaveLength(1);
        expect(c.totalFloorAreaSquareMetres).toBe(55);
        // Running costs: 36598 pence is £365.98, 25034 is £250.34 (worked by hand).
        const costs = screen.getByRole("region", {
            name: "Running costs (the certificate’s estimates, not your bills)",
        });
        const rows = within(costs).getAllByRole("row");
        expect(rows).toHaveLength(4);
        expect(rows[1]).toHaveTextContent(/Heating.*£365\.98.*£250\.34.*a year/);
        expect(rows[2]).toHaveTextContent(/Hot water.*£200\.40.*£180\.43/);
        expect(rows[3]).toHaveTextContent(/Lighting.*£123\.45.*£84\.23/);
        expect(costs).not.toHaveTextContent(/£\d[\d.,]*\s*a year in total|Total/);
        // Parts: six, each with "N of 5 stars" as text.
        const parts = within(
            screen.getByRole("region", { name: "The home, part by part" }),
        ).getAllByRole("listitem");
        expect(parts).toHaveLength(6);
        expect(parts[0]).toHaveTextContent(
            /Walls.*Solid brick, as built, no insulation \(assumed\).*1 of 5 stars/,
        );
        expect(parts[1]).toHaveTextContent(/Windows.*3 of 5 stars/);
        // Improvements in sequence, with the register's hyphen shown as an en dash and 13900 pence as £139.
        const improvements = screen.getByRole("region", {
            name: "Suggested improvements (the certificate’s, in its order)",
        });
        expect(improvements).toHaveTextContent(
            "Estimates from the certificate, not quotes and not your bills.",
        );
        const items = within(improvements).getAllByRole("listitem");
        expect(items.map((li) => li.textContent)).toEqual([
            expect.stringMatching(
                /^1Low energy lighting for all fixed outletsIndicative cost£220 – £250Typical saving£139 a year$/,
            ),
            expect.stringMatching(/^2Solar water heating.*£4,000 – £7,000.*£49 a year$/),
            expect.stringMatching(
                /^3Solar photovoltaic panels, 2\.5 kWp.*£8,000 – £10,000.*£286 a year$/,
            ),
        ]);
        // Print and the register link, which carries no number.
        expect(screen.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
        expect(screen.getByRole("link", { name: "EPC register ↗" })).toHaveAttribute(
            "href",
            "https://www.gov.uk/find-energy-certificate",
        );
        // The reference strip replaces "How we got this".
        expect(screen.queryByText("How we got this")).toBeNull();
        expect(screen.getByRole("link", { name: "About the data" })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        expect(screen.getByRole("link", { name: "Privacy notice" })).toHaveAttribute(
            "href",
            "/privacy",
        );
        // No verdict word (ENERGY-42) and no number outside the field (ENERGY-57).
        const text = document.body.textContent ?? "";
        expect(text).not.toMatch(/\b(good|bad|safe|verified|approved|recommended)\b/i);
        expect(text).not.toContain("0000-0000-0000-0000-0001");
        // ENERGY-50: with no notice, the sample note takes the focus, so it is heard first.
        expect(screen.getByText(/made-up example/).closest("p")).toHaveFocus();
    });

    it("ENERGY-22, ENERGY-23: an older certificate has a notice with its date and nothing more, and the facts below", async () => {
        const { search } = setup(shown("0002"));
        await search("0000-0000-0000-0000-0002");
        const notice = screen.getByRole("status");
        // validUntil 2024-06-10 in the file.
        expect(notice).toHaveTextContent(
            "This certificate is more than 10 years old. Valid until 10 June 2024.",
        );
        expect(screen.getByRole("heading", { name: "Energy rating" })).toBeVisible();
    });

    it("ENERGY-21: the 29 February sample shows 28 February 2026 as the file holds it", async () => {
        const { search } = setup(shown("0008"));
        await search("0000-0000-0000-0000-0008");
        expect(screen.getByRole("status")).toHaveTextContent("Valid until 28 February 2026.");
    });

    it("ENERGY-25: a replaced certificate quotes its status, points to GOV.UK and shows no valid-until date", async () => {
        const { search } = setup(shown("0003"));
        await search("0000-0000-0000-0000-0003");
        const notice = screen.getByRole("status");
        expect(notice).toHaveTextContent("A newer certificate has replaced this one.");
        expect(notice).toHaveTextContent("Look for the newer certificate on GOV.UK.");
        expect(
            within(notice).getByRole("link", { name: "Find an energy certificate (gov.uk) ↗" }),
        ).toBeVisible();
        expect(screen.queryByText(/Valid until/)).toBeNull();
        expect(screen.queryByText(/more than 10 years old/)).toBeNull();
        expect(screen.getByText("Registered 12 September 2022")).toBeVisible();
        expect(screen.getByText("Inspected 11 September 2022")).toBeVisible();
    });

    it("ENERGY-27: a cancelled certificate quotes its status with no pointer and no valid-until date", async () => {
        const { search } = setup(shown("0004"));
        await search("0000-0000-0000-0000-0004");
        const notice = screen.getByRole("status");
        expect(notice).toHaveTextContent("The register has cancelled this certificate.");
        expect(within(notice).queryByRole("link")).toBeNull();
        expect(screen.queryByText(/Valid until/)).toBeNull();
        expect(screen.getByText("Registered 1 March 2023")).toBeVisible();
    });

    it("ENERGY-36: facts missing from the older schema read Not on this certificate, never blank or zero", async () => {
        const { search } = setup(shown("0007"));
        await search("0000-0000-0000-0000-0007");
        expect(screen.getByText("Property type: Not on this certificate")).toBeVisible();
        expect(screen.getByText("Built form: Not on this certificate")).toBeVisible();
        // Each pill's words are one text run inside a single inner span, so the flex pill cannot drop a space (visual review P3-1).
        for (const pill of document.querySelectorAll(".epc-pill, .epc-gap")) {
            expect(pill.children).toHaveLength(1);
        }
        expect(screen.getByRole("region", { name: "The home, part by part" })).toHaveTextContent(
            /The home, part by part\s*Not on this certificate$/,
        );
        expect(
            screen.getByRole("region", {
                name: "Suggested improvements (the certificate’s, in its order)",
            }),
        ).toHaveTextContent(/Not on this certificate$/);
    });

    it.each([
        ["not-domestic", "This page covers home energy certificates only."],
        ["not-yet-covered", "Wales is not yet covered."],
        [
            "not-found",
            "We couldn’t find a certificate with that number. Check the number, or find it on GOV.UK.",
        ],
        ["unavailable", "Not known right now"],
        [
            "samples-only",
            "Only the sample certificates can be shown while the register is not connected. Look for this number on GOV.UK.",
        ],
    ] as const)(
        "ENERGY-29, ENERGY-31 to ENERGY-34, ENERGY-61: %s shows one panel with the GOV.UK link and no rating, cost or print button",
        async (kind, text) => {
            const { search } = setup((typed) => ({ kind, typed }));
            await search("0000-0000-0000-0000-0404");
            const panel = screen.getByRole("status");
            expect(panel).toHaveTextContent(text);
            expect(
                within(panel).getByRole("link", { name: "Find an energy certificate (gov.uk) ↗" }),
            ).toBeVisible();
            expect(screen.queryByRole("heading", { name: "Energy rating" })).toBeNull();
            expect(screen.queryByText(/£/)).toBeNull();
            expect(screen.queryByRole("button", { name: "Print or save as PDF" })).toBeNull();
        },
    );

    it("ENERGY-33: unavailable reads the approved sentence and nothing that looks like zero", async () => {
        const { search } = setup((typed) => ({ kind: "unavailable", typed }));
        await search("0000-0000-0000-0000-0503");
        expect(screen.getByRole("status")).toHaveTextContent(
            "The energy certificate register isn’t answering. Try again in a few minutes, or look on GOV.UK.",
        );
        expect(screen.getByRole("status").textContent).not.toMatch(/\b0\b|£0/);
    });

    it("ENERGY-09: while the answer is on its way the button reads Checking, a skeleton shows and a second press does nothing", async () => {
        let release: (state: LookupState) => void = () => {};
        const action = vi.fn(
            (): Promise<LookupState> => new Promise((resolve) => (release = resolve)),
        );
        const { container } = render(<EnergyLookup action={action} />);
        fireEvent.change(screen.getByLabelText("Certificate number"), {
            target: { value: "0000-0000-0000-0000-0001" },
        });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Search" }));
        });
        const button = screen.getByRole("button", { name: "Checking" });
        expect(button).toHaveAttribute("aria-disabled", "true");
        expect(container.querySelector("[data-epc-result='checking']")).not.toBeNull();
        expect(container.querySelector("[role='progressbar'], .spinner")).toBeNull();
        // The page loader, with its label for a real lookup, beside the skeleton (#625). It is silent; one persistent polite region,
        // outside the aria-busy block, carries the announcement.
        const loader = container.querySelector(".vg-loader")!;
        expect(loader).toHaveAttribute("data-size", "sm");
        expect(loader).toHaveTextContent("Checking official records…");
        expect(loader).not.toHaveAttribute("role");
        const announcer = container.querySelector("[data-epc-announcer]")!;
        expect(announcer).toHaveAttribute("aria-live", "polite");
        expect(announcer.closest("[aria-busy]")).toBeNull();
        expect(announcer).toHaveTextContent("Checking official records…");
        await act(async () => {
            fireEvent.click(button);
        });
        expect(action).toHaveBeenCalledTimes(1);
        await act(async () => {
            release({
                kind: "shown",
                certificate: sample("0001"),
                sample: true,
                typed: "0000-0000-0000-0000-0001",
            });
        });
        expect(await screen.findByRole("heading", { name: "Energy rating" })).toBeVisible();
    });

    it("ENERGY-50: the notice of a replaced certificate takes the focus, so it is heard before the facts", async () => {
        const { search } = setup(shown("0003"));
        await search("0000-0000-0000-0000-0003");
        const notice = screen.getByRole("status");
        expect(notice).toHaveFocus();
        expect(notice).toHaveTextContent("A newer certificate has replaced this one.");
        // The sample note sits before the focused notice, so the notice names it as its description (it is still announced).
        expect(notice).toHaveAccessibleDescription(
            "This certificate is a made-up example while the register is not connected.",
        );
    });

    it("ENERGY-50: a panel's first line takes the focus", async () => {
        const { search } = setup((typed) => ({ kind: "samples-only", typed }));
        await search("1234-5678-9012-3456-7890");
        expect(screen.getByText(/Only the sample certificates can be shown/)).toHaveFocus();
    });

    it("FE-115: while the register is not connected, no line says the number goes to the register", async () => {
        const { search } = setup(shown("0001"));
        expect(document.body.textContent).not.toMatch(
            /We send the number|Sent only to the GOV\.UK register/,
        );
        expect(screen.getByText("No address or postcode is shown or kept.")).toBeVisible();
        expect(screen.getByText("No address shown or stored")).toBeVisible();
        await search("0000-0000-0000-0000-0001");
        expect(document.body.textContent).not.toMatch(
            /We send the number|Sent only to the GOV\.UK register/,
        );
        expect(screen.getByRole("link", { name: "About the data" })).toBeVisible();
    });

    it("FE-115: once the register is connected, the approved lines come back unchanged", async () => {
        const action = vi.fn(async (_previous: LookupState, form: FormData) =>
            shown("0001")(String(form.get("number"))),
        );
        render(<EnergyLookup action={action} connected />);
        expect(screen.getByText("Sent only to the GOV.UK register")).toBeVisible();
        expect(
            screen.getByText(
                "We send the number to the government’s energy certificate register to look it up; it doesn’t go anywhere else. No address or postcode is shown or kept.",
            ),
        ).toBeVisible();
        fireEvent.change(screen.getByLabelText("Certificate number"), {
            target: { value: "0000-0000-0000-0000-0001" },
        });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Search" }));
        });
        expect(
            screen.getByText(
                "We send the number to the government’s energy certificate register to look it up; it doesn’t go anywhere else.",
            ),
        ).toBeVisible();
    });

    it("ENERGY-50: the unavailable panel focuses its first paragraph, named with its heading, like the other panels", async () => {
        const { search } = setup((typed) => ({ kind: "unavailable", typed }));
        await search("0000-0000-0000-0000-0503");
        const body = screen.getByText(/The energy certificate register isn’t answering/);
        expect(body).toHaveFocus();
        expect(body).toHaveAccessibleName(
            "Not known right now The energy certificate register isn’t answering. Try again in a few minutes, or look on GOV.UK.",
        );
    });
});
