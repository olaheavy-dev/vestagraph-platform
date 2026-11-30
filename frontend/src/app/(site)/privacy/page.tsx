import Link from "next/link";
import type { ReactNode } from "react";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";

// Privacy notice (PRIV-01 to PRIV-21, docs/specs/pilot/public-pages.feature). Static text, no figures. Every sentence is the
// scenarios' "it says" clause in plain wording; the design canvas could not be read, so the words around the decided facts are
// proposed, for the founder's copy review. A legal part that no record decides is the SE-02 placeholder (SE-07), never finished
// text. The controller's name is written here only because decision 0065 lets the built Privacy notice carry it.

const LINK = "text-link underline underline-offset-4";
const EMAIL = "privacy@vestagraph.co.uk";
const ICO = "https://ico.org.uk/make-a-complaint/";

function Section({ title, children }: { title: string; children: ReactNode }) {
    const id = title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
        <section aria-labelledby={id} className="flex flex-col gap-3">
            <h2 id={id} className="font-display text-2xl font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

// A legal part still to be written (SE-07): a "Placeholder" label (or "Placeholder: <what it covers>" where one scenario sentence
// lists several parts, one box for the group), then the SE-02 text in its dashed box. The draft line is labelled "Draft".
function Legal({ covers, draft = false }: { covers?: string; draft?: boolean }) {
    const label = draft ? "Draft" : covers ? `Placeholder: ${covers}` : "Placeholder";
    return (
        <div className="flex flex-col items-start gap-1">
            <p className="text-sm">{label}</p>
            {draft ? (
                <Placeholder text={PLACEHOLDERS.draftWording} draft />
            ) : (
                <Placeholder text={PLACEHOLDERS.legalToWrite} />
            )}
        </div>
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
        <div className="mx-auto flex max-w-(--max-width-page) flex-col items-start gap-8 px-4 py-8 md:px-8 [&>*]:max-w-(--max-width-wide)">
            <Link
                href="/"
                className="text-link inline-flex min-h-11 items-center underline underline-offset-4"
            >
                ← Back to Vestagraph
            </Link>
            <header className="flex flex-col gap-2">
                <h1 className="font-display text-3xl font-semibold">Privacy notice</h1>
                <p>
                    This notice is not finished. The parts marked “{PLACEHOLDERS.legalToWrite}” are
                    not yet written.
                </p>
            </header>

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
                <p>
                    There are three choices: “Remember postcodes on this device”, “Remember councils
                    on this device” and “Remember these on this device” (the limits you set in
                    priorities). Each is off until you turn it on, and each is its own choice.
                </p>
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
                <p>
                    The sources of the facts are in{" "}
                    <Link href="/about-the-data" className={LINK}>
                        About the data
                    </Link>
                    .
                </p>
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
                <p>
                    How to connect them is at{" "}
                    <Link href="/use-in-chatgpt-or-claude" className={LINK}>
                        Use in ChatGPT or Claude
                    </Link>
                    .
                </p>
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
                    Your messages, including any health or similar details you type, go to
                    Anthropic. Anthropic processes them in the US or “global”, deletes them within
                    30 days, and keeps content its systems flag for up to 2 years. The safeguard for
                    the transfer is the UK Addendum to Anthropic’s data processing agreement.
                </p>
                <p>
                    The words of real chats are kept 14 days in our own Neon database (London), with
                    the identifier filter and the consent receipt, then deleted. They are gone from
                    Neon’s 7-day history a week later.
                </p>
                <p>
                    Traces without the words go to LangSmith (LangChain) in its EU region (the
                    Netherlands), as a processor of trace data only.
                </p>
                <p>
                    The IP address is used in memory for the day’s count of 15 messages and is never
                    stored.
                </p>
                <p>
                    Special category details, such as health details, are handled only on your
                    explicit consent, given when you tap “Agree and start chat”.
                </p>
                <p>The chat sets no cookies and stores nothing on your device.</p>
                <p>The AI model that writes chat answers may not use your chats for training.</p>
                <p>
                    Answering your questions, and the day’s limit and bot check, are on legitimate
                    interests. Keeping chat words 14 days to fix problems is on legitimate
                    interests. Special category details such as health details are on your explicit
                    consent. Answering privacy requests is on legal obligation. Anonymous daily
                    counts are not personal data.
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
        </div>
    );
}
