import { render, screen, within } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import Privacy from "./page";

// Privacy notice (SE-13, decision 0069): only what is live. The board's touches stay (run-in leads, "Placeholder · <what it covers>"
// labels inside the boxes); the Maps, ChatGPT and Claude, energy certificate and chat sections and the three "Remember" choices
// return with their features (PRIV-11 to PRIV-13, PRIV-18, PRIV-20 and PRIV-21 in docs/specs/pilot/public-pages.feature).
describe("Privacy notice page", () => {
    it("page_rendered_hasOnlyTheLiveSectionsInOrder_PRIV02", () => {
        render(<Privacy />);
        expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
            "Who we are",
            "What we collect and what we never collect",
            "Checking an area",
            "Remembering things on your device",
            "Report a problem counts",
            "The bot check",
            "Rate limits",
            "Links to other sites",
            "Hosting and security",
            "Your rights",
            "Contact",
        ]);
    });

    it("page_rendered_describesNothingThatIsNotLive_SE13", () => {
        render(<Privacy />);
        const text = document.body.textContent ?? "";
        for (const gone of [
            "OpenFreeMap",
            "Neon",
            "LangSmith",
            "Anthropic",
            "Remember councils",
            "Remember these",
            "ChatGPT",
            "certificate number",
            "City Explorer",
            "Frankfurt",
        ]) {
            expect(text, gone).not.toContain(gone);
        }
        // Report a problem has no per-IP limit of its own (#484): the notice names no such limit and no record ID (none is public yet, #349).
        expect(text).not.toMatch(/per[- ]IP|record ID/i);
    });

    it("page_rendered_leadsTheWhyAndKeepingParagraphsWithRunInLeads_PRIV23", () => {
        render(<Privacy />);
        for (const [name, leads] of [
            ["Checking an area", ["Why, and on what basis.", "How long we keep it."]],
            ["Remembering things on your device", ["Why, and on what basis."]],
            ["Report a problem counts", ["Why, and on what basis.", "How long we keep it."]],
            ["The bot check", ["Why, and on what basis.", "How long we keep it."]],
            ["Rate limits", ["Why, and on what basis.", "How long we keep it."]],
            ["Hosting and security", ["Why, and on what basis.", "How long it is kept."]],
            ["Contact", ["Why, and on what basis."]],
            ["Your rights", ["Your right to object."]],
        ] as const) {
            const region = screen.getByRole("region", { name });
            const found = Array.from(region.querySelectorAll("p > strong")).map(
                (strong) => strong.textContent,
            );
            expect(found, name).toEqual(leads);
            for (const strong of region.querySelectorAll("p > strong")) {
                expect(strong.parentElement!.firstElementChild).toBe(strong);
            }
        }
    });

    it("page_rendered_statesTheLawfulBasesOnlyWhere0069And0063DecideThem_PRIV23", () => {
        render(<Privacy />);
        const text = (document.body.textContent ?? "").replace(/\s+/g, " ");
        const bases = [
            ...text.matchAll(
                /legitimate interests|legal obligation|contract|public task|vital interests/gi,
            ),
        ].map((match) => match[0].toLowerCase());
        expect(bases.sort()).toEqual([
            "legal obligation",
            "legitimate interests",
            "legitimate interests",
            "legitimate interests",
            "legitimate interests",
            "legitimate interests",
            "legitimate interests",
        ]);
    });

    it("page_rendered_listsTheFourHostingServicesAsAList_PRIV19", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Hosting and security" });
        const items = within(within(region).getByRole("list"))
            .getAllByRole("listitem")
            .map((li) => li.textContent?.split(" ")[0]);
        expect(items).toEqual(["Cloudflare", "DigitalOcean", "Caddy,", "Our"]);
    });

    it("page_rendered_namesNoMoreThanTheDecidedPeriods_PRIV25", () => {
        render(<Privacy />);
        const text = document.body.textContent ?? "";
        const periods = [
            ...text.matchAll(/\b\d+[- ](?:days?|years?|months?|weeks?|hours?)\b/gi),
        ].map((match) => match[0]);
        expect(periods.length).toBeGreaterThan(0);
        // 31 days (Cloudflare), 12 months (Recent postcodes, SE-08) and 90 days (Report a problem's counts, BE-50) are the only periods the records decide.
        for (const period of periods) expect(period).toMatch(/^(?:31 days|12 months|90 days)$/);
    });

    it("page_rendered_hasOneLabelledPlaceholderInContactAndNoOtherDraftText_PRIV24", () => {
        render(<Privacy />);
        const boxes = Array.from(document.querySelectorAll("[data-placeholder]"));
        expect(boxes).toHaveLength(1);
        expect(boxes[0]!.textContent).toBe(PLACEHOLDERS.legalToWrite);
        expect(boxes[0]!.hasAttribute("data-draft")).toBe(false);
        const label = boxes[0]!
            .closest("[data-placeholder-box]")!
            .querySelector("[data-placeholder-label]")!;
        expect(label.textContent).toBe(
            "Placeholder · the mail service that receives privacy@ email and how long request emails are kept",
        );
        expect(screen.getByRole("region", { name: "Contact" }).contains(boxes[0]!)).toBe(true);
        // The string is on the page twice: in the box and in the intro line (PRIV-01), which goes when the mailbox is set up.
        const count = (document.body.textContent ?? "").split(PLACEHOLDERS.legalToWrite).length - 1;
        expect(count).toBe(2);
    });

    it("page_rendered_namesTheControllerOnce_0065", () => {
        render(<Privacy />);
        const who = screen.getByRole("region", { name: "Who we are" });
        expect(who).toHaveTextContent(/The controller is .+, a private individual\./);
        expect(who).toHaveTextContent("privacy@vestagraph.co.uk");
    });

    it("page_rendered_linksTheIcoComplaintPage_PRIV14", () => {
        render(<Privacy />);
        expect(screen.getByRole("link", { name: "the ICO's complaint page" })).toHaveAttribute(
            "href",
            "https://ico.org.uk/make-a-complaint/",
        );
    });

    it("page_rendered_describesTheOneLiveDeviceChoiceAndNoOther_PRIV06", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Remembering things on your device" });
        expect(region).toHaveTextContent("“Remember postcodes on this device”");
        expect(region).toHaveTextContent("the last 5 postcodes");
        expect(region).toHaveTextContent("at most 12 months");
        expect(region).toHaveTextContent("“Turn off” deletes the list and the setting");
        expect(region).toHaveTextContent("PECR");
        expect(region.textContent).not.toMatch(/cookie|council|priorit/i);
    });

    it("page_rendered_describesTheReportCountsAndTheBotCheckAsTheCodeDoesIt_PRIV07_PRIV08", () => {
        render(<Privacy />);
        const counts = screen.getByRole("region", { name: "Report a problem counts" });
        expect(counts).toHaveTextContent("“Wrong”, “Out of date” or “Missing something”");
        expect(counts).toHaveTextContent("There is no free text");
        expect(counts).toHaveTextContent(
            "The postcode, any client key and your IP address are never stored. The counts hold no row for each report and no time finer than the day.",
        );
        expect(counts).toHaveTextContent("These lines hold no IP address and none of the report.");
        expect(counts).toHaveTextContent("lost when it restarts");
        expect(counts).toHaveTextContent("Once they are in a database, they are kept 90 days.");
        expect(counts).toHaveTextContent("never published");
        expect(counts).toHaveTextContent("Counts are not personal data once they are counted.");
        expect(counts).toHaveTextContent("Receiving a report is on legitimate interests.");
        expect(counts.querySelectorAll("[data-placeholder]")).toHaveLength(0);
        const bot = screen.getByRole("region", { name: "The bot check" });
        expect(bot).toHaveTextContent("ALTCHA");
        expect(bot).toHaveTextContent(
            "Our own server sets and checks it, so no outside bot-check service is used.",
        );
        // Cloudflare sees every request, a report included (0069 assessment 1), so the section never says no outside company sees you.
        expect(bot).toHaveTextContent("Like every request, it passes through Cloudflare");
        expect(bot).not.toHaveTextContent("no outside company");
        expect(bot).toHaveTextContent(
            "The bot check sets no cookies and stores nothing on your device.",
        );
        expect(bot).toHaveTextContent("until it expires");
        expect(bot).toHaveTextContent("at most 60 reports an hour");
        expect(bot.querySelectorAll("[data-placeholder]")).toHaveLength(0);
        // The chat is not live (SE-13), and no record ID is public yet (#349).
        for (const region of [counts, bot])
            expect(region.textContent).not.toMatch(/chat|record ID/i);
    });

    it("page_rendered_namesTheGoogleMapsLinkAsTheOneLinkThatCarriesThePostcode_PRIV10", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Links to other sites" });
        expect(region).toHaveTextContent("“Open in Google Maps”");
        expect(region).toHaveTextContent("Google will see this postcode");
        expect(region).toHaveTextContent("Nothing is sent until you choose the link");
        expect(region).toHaveTextContent("no referrer");
        expect(region.textContent).not.toMatch(/satellite|for example/i);
        const link = within(region).getByRole("link", { name: "About the data" });
        expect(link).toHaveAttribute("href", "/about-the-data");
        expect(link.className).toContain("arrow-link");
    });

    it("page_rendered_listsRectificationAmongTheRights_Art13_2b", () => {
        render(<Privacy />);
        expect(screen.getByRole("region", { name: "Your rights" })).toHaveTextContent(
            "to have it corrected or erased, or to have its use restricted",
        );
    });

    it("page_rendered_putsTheRightToObjectInItsOwnParagraph_Art21_4", () => {
        render(<Privacy />);
        const region = screen.getByRole("region", { name: "Your rights" });
        const lead = Array.from(region.querySelectorAll("p > strong")).find(
            (strong) => strong.textContent === "Your right to object.",
        )!;
        const paragraph = lead.parentElement!;
        expect(paragraph.firstElementChild).toBe(lead);
        expect(paragraph.textContent).toContain("legitimate interests");
        expect(paragraph.textContent).not.toMatch(/erased|restricted|copy of the data/);
    });

    it("page_rendered_sayThatOnlyOurOwnLogsDropTheAddress_P2_3", () => {
        render(<Privacy />);
        const text = document.body.textContent ?? "";
        expect(text).toContain("before our own logs are written");
        expect(text).not.toContain("a place name");
        expect(text).toContain("Caddy’s own error log holds no IP address, web address or headers");
    });
});
