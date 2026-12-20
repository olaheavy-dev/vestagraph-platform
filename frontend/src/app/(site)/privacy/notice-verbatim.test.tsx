import { render } from "@testing-library/react";
import Privacy from "./page";

// The notice's words, exactly as they were on main before the Layered Privacy Notice redesign (#605, c18cb6b): the redesign changes
// layout only, so every paragraph, list item and link must still be on the page, in the same section and the same order. The
// controller's name is read from the page (decision 0065 keeps it out of every other file), so "{controller}" stands for it here.
// The basis labels on the closed rows (`data-basis-pill`) are left out: they quote a phrase from their section and are checked in page.test.tsx.
// Changed on 20 Dec 2026 (decision 0071): the contact is hello@vestagraph.com, the intro line "This notice is not finished…" and the
// Contact placeholder are gone, and the mail-service sentence is written.

const SECTIONS: Record<string, readonly string[]> = {
    "Who we are": [
        "P: Vestagraph shows facts about an area in England, each with where it came from and its date. You do not need an account to check an area.",
        "P: The controller is {controller}, a private individual.",
        "P: You can contact the controller at hello@vestagraph.com.",
    ],
    "What we collect and what we never collect": [
        "P: The postcode you type is only used to show your result. It travels in the part of the link after the “#” or in the body of a request, never in a query string or an address that reaches a log.",
        "P: Searches are not kept against you.",
        "P: When you visit, Cloudflare and our server receive your IP address and browser details. “Hosting and security” says what each keeps.",
        "P: IP addresses are dropped or anonymised before our own logs are written.",
        "P: Why we handle each thing, on what basis and for how long is in “Checking an area”, “Report a problem counts”, “The bot check”, “Rate limits” and “Hosting and security”.",
    ],
    "Checking an area": [
        "P: When you check an area, the postcode you type travels after the “#” of the link and in the body of the request our server answers. It is used only to give you the result, and it is never stored or logged.",
        "P: The sample postcodes (NB1 4XY, NB7 1RR and NB9 9ZZ) and “Try a sample” use data inside the page and send nothing.",
        "P: When you open or copy the address of a result, the postcode is after the “#”, which your browser does not send to a server.",
        "P: You do not have to type a postcode: you can try the sample postcodes instead.",
        "P: Why, and on what basis. To give you the result you asked for. This is on legitimate interests.",
        "P: How long we keep it. We do not keep it: the postcode is dropped when the answer is sent.",
    ],
    "Remembering things on your device": [
        "P: There is one choice: “Remember postcodes on this device”. It is off until you press “Turn on”, and nothing is stored before then.",
        "P: When it is on, your browser keeps the last 5 postcodes you check, each with the date you checked it, in this browser’s storage. They are never sent to us. Anyone using this device can see them.",
        "P: An entry is kept at most 12 months, and older entries are dropped automatically. “Clear” deletes the list and leaves the setting on. “Turn off” deletes the list and the setting.",
        "P: Why, and on what basis. To let you open a postcode again without typing it. Storing the list on your device needs your consent under the Privacy and Electronic Communications Regulations (PECR). Pressing “Turn on” gives it, and “Turn off” withdraws it.",
    ],
    "Report a problem counts": [
        "P: When you choose a reason (“Wrong”, “Out of date” or “Missing something”) for a fact, we add one to that day’s count for the fact’s source and topic, the council where our data holds one, and the reason. There is no free text.",
        "P: The postcode, any client key and your IP address are never stored. The counts hold no row for each report and no time finer than the day.",
        "P: Sending a report makes two requests to our app: one for the bot check and one with the report. Each writes the log line that every request to our app writes: the method, the route, the status, the time, how long it took and a random request number. These lines hold no IP address and none of the report.",
        "P: The counts are used only by us to see what needs checking and are never published. Counts are not personal data once they are counted.",
        "P: Why, and on what basis. To find facts that may be wrong, out of date or missing, so they can be checked. Receiving a report is on legitimate interests.",
        "P: How long we keep it. Until our database exists, the counts are kept only in the server’s memory and are lost when it restarts. Once they are in a database, they are kept 90 days. A finished day’s counts are also written to our app’s log, which is kept by size, not by date.",
    ],
    "The bot check": [
        "P: When you report a problem, your device works out an ALTCHA proof of work: a small calculation that makes it costly for a program to send many reports. Our own server sets and checks it, so no outside bot-check service is used. Like every request, it passes through Cloudflare, described in “Hosting and security”.",
        "P: The bot check sets no cookies and stores nothing on your device.",
        "P: The site accepts at most 60 reports an hour in total. This is a starting value and may change. To keep to it, our server keeps the time of each report that passes the bot check for one hour, in its memory only, with nothing else about the report. Cloudflare’s limit on requests from one IP address, described in “Rate limits”, applies as well.",
        "P: Our server keeps each proof it accepts until the proof expires, so the same proof is not accepted twice. This list is kept only in the server’s memory and is lost when it restarts.",
        "P: Why, and on what basis. To stop one actor flooding the counts. This is on legitimate interests.",
        "P: How long we keep it. Each used proof is kept in the server’s memory until it expires, and the time of each report for one hour.",
    ],
    "Rate limits": [
        "P: Cloudflare limits how many requests one IP address can send to our API: 60 requests in 10 seconds. These are starting values and may change.",
        "P: An IP address can be personal data.",
        "P: Why, and on what basis. To block abuse and keep the site available and secure. This is on legitimate interests.",
        "P: How long we keep it. We keep no count ourselves. Cloudflare’s own records are described in “Hosting and security”.",
    ],
    "Links to other sites": [
        "P: One link on a result carries your postcode to another site: “Open in Google Maps”. Google will see this postcode. Nothing is sent until you choose the link.",
        "P: The other links on a result, such as those to GOV.UK, Ofcom and UKradon, open another site and carry no postcode. That site sees your visit once you follow the link.",
        "P: Every link opens in a new tab with no referrer, so the other site is not told which page you came from. The other site’s own privacy notice applies to what it receives. The links never pass through our logs.",
        "A: About the data →",
    ],
    "Hosting and security": [
        "P: These services take part when you visit:",
        "LI: Cloudflare proxies every request to Vestagraph. It keeps its own request analytics, which hold IP addresses and no postcodes, for about 31 days. We never export or copy them. Cloudflare is a US company. Its customer data processing agreement relies on the UK extension to the EU-US Data Privacy Framework and, for UK data otherwise, on the EU standard clauses with the ICO’s UK Addendum.",
        "LI: DigitalOcean runs our server in London. It is a US company. Its data processing agreement relies on the Data Privacy Framework’s UK Extension, then a UK addendum. It does not promise to keep data in London.",
        "LI: Caddy, the web server in front of our app, keeps no access log for Vestagraph. Your IP address, the web address you asked for and the request headers are removed from its error entries.",
        "LI: Our app never receives your IP address, because Caddy removes it first. Its logs hold no postcode and no IP address.",
        "P: Why, and on what basis. To deliver the pages and keep the site available and secure. This is on legitimate interests.",
        "P: How long it is kept. Cloudflare keeps its analytics for about 31 days. Our app’s containers keep their logs by size, not by date: 3 files of 10 MB each, and the oldest lines are overwritten. Those logs hold no IP address or postcode. Caddy’s own error log holds no IP address, web address or headers and has no size limit yet.",
    ],
    "Your rights": [
        "P: You can ask for a copy of the data we hold about you, to have it corrected or erased, or to have its use restricted. We answer without undue delay and at the latest within one month. If a request is complex, the law may let us take longer, and we would tell you.",
        "P: You can withdraw your consent to “Remember postcodes on this device” at any time by pressing “Turn off”, which deletes the list.",
        "P: Your right to object. You can object to our use of your data, because we use it on legitimate interests. We will stop unless we can show compelling legitimate grounds that override your interests, rights and freedoms, or the use is for legal claims. To object, email hello@vestagraph.com.",
        "P: We hold almost nothing that identifies you, so we act on a request when you give enough to find your data.",
        "P: We do not use your data for profiling.",
        "P: You have the right to complain to the ICO, using the ICO's complaint page.",
    ],
    Contact: [
        "P: You can contact us at hello@vestagraph.com.",
        "P: Why, and on what basis. Answering a privacy request is on legal obligation.",
        "P: Email to hello@vestagraph.com reaches us through Cloudflare Email Routing, which forwards it to our Gmail inbox (Google). Our replies are sent through Resend. We keep a privacy request email and our reply for 12 months after we answer, then delete them. We keep them on legitimate interests, to show how we handled a request.",
    ],
};

const LINKS = [
    "← Back to Vestagraph -> /",
    "hello@vestagraph.com -> mailto:hello@vestagraph.com",
    "About the data → -> /about-the-data",
    "hello@vestagraph.com -> mailto:hello@vestagraph.com",
    "the ICO's complaint page -> https://ico.org.uk/make-a-complaint/",
    "hello@vestagraph.com -> mailto:hello@vestagraph.com",
] as const;

const clean = (el: Element) => {
    const copy = el.cloneNode(true) as Element;
    for (const pill of copy.querySelectorAll("[data-basis-pill]")) pill.remove();
    return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
};

function controller(): string {
    const who = Array.from(document.querySelectorAll("p")).map((p) => p.textContent ?? "");
    const line = who.find((text) => text.startsWith("The controller is "))!;
    return /^The controller is (.+), a private individual\.$/.exec(line)![1]!;
}

describe("Privacy notice wording is unchanged by the redesign (#605)", () => {
    it("page_rendered_hasNoIntroLineUnderTheHeading_PRIV01", () => {
        render(<Privacy />);
        expect(document.querySelector("h1 + p")).toBeNull();
        expect(document.body.textContent).not.toContain("This notice is not finished");
    });

    it("page_rendered_keepsEveryParagraphListItemAndLinkOfEachSection_inOrder", () => {
        render(<Privacy />);
        const name = controller();
        const regions = Array.from(
            document.querySelectorAll("main section, section[aria-labelledby]"),
        );
        const found: Record<string, string[]> = {};
        for (const region of regions) {
            const title = region.querySelector("h2")?.textContent ?? "";
            if (!(title in SECTIONS)) continue;
            found[title] = Array.from(region.querySelectorAll("p, li, a.arrow-link"))
                .filter((el) => !el.closest("[data-basis-pill]"))
                .map((el) => `${el.tagName}: ${clean(el)}`);
        }
        const expected = Object.fromEntries(
            Object.entries(SECTIONS).map(([title, lines]) => [
                title,
                lines.map((line) => line.replace("{controller}", name)),
            ]),
        );
        expect(found).toEqual(expected);
    });

    it("page_rendered_keepsEveryLinkWithItsAddress", () => {
        render(<Privacy />);
        expect(
            Array.from(document.querySelectorAll("a")).map(
                (a) => `${a.textContent} -> ${a.getAttribute("href")}`,
            ),
        ).toEqual(LINKS);
    });

    // No new wording anywhere: the page's whole text, labels removed and whitespace ignored, is the old page's text. The section numbers
    // are CSS counters (no text), and the factual chips, band heading and keeping-period labels the review drew are left out until the
    // founder approves their wording (#605, Founder questions).
    it("page_rendered_addsNoWordsBeyondTheNoticeAndItsQuotedBasisLabels", () => {
        const { container } = render(<Privacy />);
        const name = controller();
        const expected =
            "← Back to Vestagraph" +
            "Privacy notice" +
            Object.entries(SECTIONS)
                .map(
                    ([title, lines]) =>
                        title + lines.map((line) => line.replace(/^[A-Z]+: /, "")).join(""),
                )
                .join("");
        const squash = (text: string) => text.replace(/\s+/g, "");
        expect(squash(clean(container))).toBe(squash(expected.replace("{controller}", name)));
    });
});
