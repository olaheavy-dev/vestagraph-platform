import type { ReactNode } from "react";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { InnerPage } from "@/components/layout/InnerPage";

// Privacy notice (PRIV-01 to PRIV-21, docs/specs/pilot/public-pages.feature). Static text, no figures. Every sentence is the
// scenarios' "it says" clause in plain wording, approved in copy review 3. The board's touches are added (founder, 30 Nov 2026,
// W6-2 "Keep sentences, add board's touches"): the run-in leads of "The chat", the three Remembering choices as a list, the
// "Placeholder · <what it covers>" labels inside the boxes, and stand-alone arrow links. The board's "Frankfurt" (PRW-13) and old
// Maps text (PRW-10) are never used: the Maps section is the one decided in FE-75. A legal part that no record decides is the SE-02 placeholder (SE-07), never finished
// text. The controller's name is written here only because decision 0065 lets the built Privacy notice carry it.

const LINK = "text-link underline underline-offset-4";
const EMAIL = "privacy@vestagraph.co.uk";
const ICO = "https://ico.org.uk/make-a-complaint/";

function Section({ title, children }: { title: string; children: ReactNode }) {
    const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
        <section aria-labelledby={id}>
            <h2 id={id}>{title}</h2>
            {children}
        </section>
    );
}

// A legal part still to be written (SE-07): the SE-02 text in its dashed box, labelled inside it "Placeholder · <what it covers>"
// (one box for the group where one scenario sentence lists several parts). The draft line is labelled "Draft".
function Legal({ covers, draft = false }: { covers?: string; draft?: boolean }) {
    if (draft) return <Placeholder text={PLACEHOLDERS.draftWording} label="Draft" draft />;
    return (
        <Placeholder
            text={PLACEHOLDERS.legalToWrite}
            label={
                covers ? `Placeholder · ${covers}` : "Placeholder · hosting and security services"
            }
        />
    );
}

function Email() {
    return (
        <a href={`mailto:${EMAIL}`} className={LINK}>
            {EMAIL}
        </a>
    );
}

export default function Privacy() {
    return (
        <InnerPage
            title="Privacy notice"
            intro={
                <>
                    This notice is not finished. The parts marked “{PLACEHOLDERS.legalToWrite}” are
                    not yet written.
                </>
            }
        >
            <Section title="Who we are">
                <p>
                    Vestagraph shows facts about an area in England, each with where it came from
                    and its date. You do not need an account to check an area.
                </p>
                <p>The controller is Sunkanmi Olawuwo, a private individual.</p>
                <p>
                    You can contact the controller at <Email />.
                </p>
            </Section>

            <Section title="What we collect and what we never collect">
                <p>
                    What you type, a postcode or a place name, is only used to show your result. It
                    travels in the part of the link after the “#” or in the body of a request, never
                    in a query string or an address that reaches a log.
                </p>
                <p>
                    Searches are not kept against you. We keep only anonymous counts, for example
                    the number of checks per day.
                </p>
                <p>
                    The limits you set in priorities are sent in the body of a request to work out
                    the comparison. They are not kept and are not logged.
                </p>
                <p>
                    The City Explorer inputs are the place name or postcode you type, your budget,
                    the council tax band you pick, and the deposit, mortgage rate and term in the
                    rent or buy section. None of them is stored or written to a server, application,
                    hosting or tracing log. Analytics never records a form field. The amounts travel
                    only in the request body, never in the address or its query string, and are not
                    in a share link or a printout.
                </p>
                <p>IP addresses are dropped or anonymised before logs are written.</p>
                <Legal covers="lawful basis and retention wording" />
            </Section>

            <Section title="Remembering things on your device">
                <p>There are three choices:</p>
                <ul className="flex list-disc flex-col gap-1.5 pl-[22px]">
                    <li>“Remember postcodes on this device”</li>
                    <li>“Remember councils on this device”</li>
                    <li>“Remember these on this device” (the limits you set in priorities)</li>
                </ul>
                <p>Each is off until you turn it on, and each is its own choice.</p>
                <p>
                    The lists of postcodes and councils are kept only in your browser and are never
                    sent to us. Remembered limits are also kept only in your browser. They are sent
                    only when you check, to work out the comparison, and are never stored or logged
                    by us. You can clear or turn off a list at any time. An entry is kept at most 12
                    months, and older entries are dropped automatically.
                </p>
                <Legal covers="lawful basis and consent position (PECR)" />
            </Section>

            <Section title="Report a problem counts">
                <p>
                    A report is counted per day, with the source, the topic or the figure, the area
                    or the fact’s public record ID and the reason (“Wrong”, “Out of date” or
                    “Missing something”). There is no free text.
                </p>
                <p>
                    The postcode, a row for each report, a time finer than the day, and any client
                    key or IP address are never stored. The counts are kept 90 days. They are used
                    only by us to see what needs checking and are never published.
                </p>
                <Legal covers="lawful basis and retention wording around the 90 days" />
            </Section>

            <Section title="The bot check">
                <p>
                    For the chat the check is ALTCHA, a proof-of-work check that your device runs
                    and that is checked on our own server, so no outside company sees you.
                </p>
                <p>
                    The chat’s check runs when you tap “Agree and start chat”, and again after a set
                    number of messages. It sets no cookies and stores nothing on your device.
                </p>
                <p>When you report a problem a bot check also runs.</p>
                <Legal covers="provider of the bot check for Report a problem" />
                <Legal covers="retention wording" />
            </Section>

            <Section title="Rate limits">
                <p>
                    To stop one visitor copying the whole dataset, we count requests to the website
                    per anonymised client key, kept briefly and never written to a log. The energy
                    certificate lookup is counted by IP address, held in memory only.
                </p>
                <p>
                    Calls from ChatGPT or Claude are limited by an overall cap and a cap for each
                    app, not for each person.
                </p>
                <p>An IP address can be personal data.</p>
                <Legal covers="lawful basis" />
            </Section>

            <Section title="Links to other sites">
                <p>
                    Some links in an area check carry the postcode to another site. Each link says
                    so before you click, and nothing is sent until you click.
                </p>
                <p>
                    The area check’s links send the postcode to the sites they name, including
                    Google Maps and its satellite view (“Google will see this postcode”).
                </p>
                <Legal covers="full list of sites that receive the postcode" />
                <p>
                    The links open with no referrer (<code>{'rel="noreferrer"'}</code>) and never
                    pass through our logs.
                </p>
                <p>The sources of the facts are in About the data.</p>
                <ArrowLink href="/about-the-data">About the data</ArrowLink>
            </Section>

            <Section title="Maps">
                <p>
                    The map’s background tiles come from OpenFreeMap, a map service run by a company
                    other than us. On a larger screen, such as a laptop or desktop computer, the map
                    loads with your result. On a phone or other small screen, it loads only when you
                    choose “Show map”. When the map loads, your browser asks OpenFreeMap for the
                    tiles for the area on screen, which is the area around the postcode you checked,
                    so OpenFreeMap receives your IP address and that area, under its own policy.
                </p>
                <p>
                    OpenFreeMap says it uses no cookies, no keys and no accounts. Its privacy policy
                    (read 19 Nov 2026) says it does not store IP addresses in its access logs, that
                    an error log may include the IP address and the address requested, that if it
                    detects abuse or a security threat it may switch IP logging on for up to 30 days
                    to investigate, and that server logs are deleted after 7 days (after at most 30
                    days for a security incident).
                </p>
                <p>
                    OpenFreeMap’s policy says it may use Cloudflare as a CDN, and that Cloudflare
                    may collect certain information under its own privacy policy.
                </p>
                <Legal covers="our own lawful basis and retention wording" />
                <p>If the map cannot load, the facts still show.</p>
            </Section>

            <Section title="Using Vestagraph in ChatGPT or Claude">
                <p>
                    Your own ChatGPT or Claude does the AI work under its own terms, and
                    Vestagraph’s server only returns sourced facts.
                </p>
                <p>
                    ChatGPT may send, with a tool call, an anonymised user ID and conversation ID,
                    an anonymised organisation ID when there is one, a rough location, a device hint
                    and your language. We do not ask for these. Claude sends nothing documented
                    beyond the question’s details.
                </p>
                <p>
                    We keep none of it. We count calls per day by tool, host, outcome, city, region,
                    country and language, and never keep what you asked. Any daily total below 10 is
                    shown as “fewer than 10”. The totals have no end date.
                </p>
                <Legal draft />
                <Legal covers="lawful basis and retention wording around the totals" />
                <p>How to connect them is at Use in ChatGPT or Claude.</p>
                <ArrowLink href="/use-in-chatgpt-or-claude">Use in ChatGPT or Claude</ArrowLink>
            </Section>

            <Section title="Energy certificate numbers">
                <p>
                    When you enter a certificate number, we send the number to the government’s
                    energy certificate register to fetch that certificate. The number is never
                    logged and never stored.
                </p>
                <p>
                    The lookup limit is counted in memory by IP address and never by the certificate
                    number.
                </p>
                <p>
                    Only the certificate’s open building fields are shown, never the address or
                    postcode fields.
                </p>
                <Legal covers="lawful basis" />
            </Section>

            <Section title="The chat">
                <p>
                    There is no sign-in in the pilot. No account, saved area or chat history is
                    kept, and the chat works without one.
                </p>
                <p>
                    <strong>Who handles your messages.</strong> Your messages, including any health
                    or similar details you type, go to Anthropic. Anthropic processes them in the US
                    or “global”, deletes them within 30 days, and keeps content its systems flag for
                    up to 2 years. The safeguard for the transfer is the UK Addendum to Anthropic’s
                    data processing agreement.
                </p>
                <p>
                    <strong>What we keep.</strong> The words of real chats are kept 14 days in our
                    own Neon database (London), with the identifier filter and the consent receipt,
                    then deleted. They are gone from Neon’s 7-day history a week later.
                </p>
                <p>
                    Traces without the words go to LangSmith (LangChain) in its EU region (the
                    Netherlands), as a processor of trace data only.
                </p>
                <p>
                    <strong>Your IP address.</strong> The IP address is used in memory for the day’s
                    count of 15 messages and is never stored.
                </p>
                <p>
                    Special category details, such as health details, are handled only on your
                    explicit consent, given when you tap “Agree and start chat”.
                </p>
                <p>The chat sets no cookies and stores nothing on your device.</p>
                <p>The AI model that writes chat answers may not use your chats for training.</p>
                <p>
                    <strong>Why, and on what basis.</strong> Answering your questions, and the day’s
                    limit and bot check, are on legitimate interests. Keeping chat words 14 days to
                    fix problems is on legitimate interests. Special category details such as health
                    details are on your explicit consent. Answering privacy requests is on legal
                    obligation. Anonymous daily counts are not personal data.
                </p>
                <p>
                    Anthropic deletes within 30 days and keeps flagged content up to 2 years. Our
                    Neon table keeps the words 14 days and Neon’s history 7 days more. LangSmith
                    keeps its traces, which have no words, 14 days. The IP address is not kept.
                </p>
            </Section>

            <Section title="Hosting and security">
                <Legal />
            </Section>

            <Section title="Your rights">
                <p>
                    You can withdraw your consent at any time: stop using the chat, and email{" "}
                    <Email /> to have kept words deleted.
                </p>
                <p>
                    We find a kept chat case by case: if you give enough to find it, we act on it.
                </p>
                <p>
                    You have the right to complain to the ICO.{" "}
                    <a href={ICO} className={LINK}>
                        the ICO&apos;s complaint page
                    </a>
                </p>
                <Legal covers="other rights wording, such as access, deletion and objection" />
            </Section>

            <Section title="Contact">
                <p>
                    You can contact us at <Email />.
                </p>
            </Section>
        </InnerPage>
    );
}
