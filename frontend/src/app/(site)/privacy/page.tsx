import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Placeholder } from "@/components/Placeholder";
import { PLACEHOLDERS } from "@/lib/placeholders";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { InnerPage } from "@/components/layout/InnerPage";

export const metadata: Metadata = { title: "Privacy notice" };

// Privacy notice (PRIV-01 to PRIV-25, docs/specs/pilot/public-pages.feature). Static text, no figures. It covers only what is live
// (SE-13, decision 0069): Who we are, what we collect, Checking an area, Remembering things on your device, Report a problem counts, The bot check
// (PRIV-07, PRIV-08: written from what #501 built, ahead of REPORT_PROBLEM_OPEN being turned on), Rate limits, Links to other sites, Hosting and security,
// Your rights and Contact. The "Remember councils" and "Remember these" choices (PRIV-06's later parts), Maps (PRIV-18), ChatGPT and Claude (PRIV-11), energy certificate numbers
// (PRIV-12) and the chat (PRIV-13, PRIV-20, PRIV-21) return, each in the pull request that opens that feature, with their
// scenarios put back into e2e/in-scope.ts. Each live section ends with "Why, and on what basis" and how long (Article 13(1)(c) and
// 13(2)(a)). The board's touches stay (founder, 30 Nov 2026, W6-2): run-in leads, the "Placeholder · <what it covers>" labels inside
// the boxes, and stand-alone arrow links. A legal part that no record decides is the SE-02 placeholder (SE-07), never finished text:
// one is left, the mail service behind privacy@ (SE-13). The controller's name is written here only because decision 0065 lets the
// built Privacy notice carry it.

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
function Legal({ covers }: { covers: string }) {
    return <Placeholder text={PLACEHOLDERS.legalToWrite} label={`Placeholder · ${covers}`} />;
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
                    The postcode you type is only used to show your result. It travels in the part
                    of the link after the “#” or in the body of a request, never in a query string
                    or an address that reaches a log.
                </p>
                <p>Searches are not kept against you.</p>
                <p>
                    When you visit, Cloudflare and our server receive your IP address and browser
                    details. “Hosting and security” says what each keeps.
                </p>
                <p>IP addresses are dropped or anonymised before our own logs are written.</p>
                <p>
                    Why we handle each thing, on what basis and for how long is in “Checking an
                    area”, “Report a problem counts”, “The bot check”, “Rate limits” and “Hosting
                    and security”.
                </p>
            </Section>

            <Section title="Checking an area">
                <p>
                    When you check an area, the postcode you type travels after the “#” of the link
                    and in the body of the request our server answers. It is used only to give you
                    the result, and it is never stored or logged.
                </p>
                <p>
                    The sample postcodes (NB1 4XY, NB7 1RR and NB9 9ZZ) and “Try a sample” use data
                    inside the page and send nothing.
                </p>
                <p>
                    When you open or copy the address of a result, the postcode is after the “#”,
                    which your browser does not send to a server.
                </p>
                <p>You do not have to type a postcode: you can try the sample postcodes instead.</p>
                <p>
                    <strong>Why, and on what basis.</strong> To give you the result you asked for.
                    This is on legitimate interests.
                </p>
                <p>
                    <strong>How long we keep it.</strong> We do not keep it: the postcode is dropped
                    when the answer is sent.
                </p>
            </Section>

            <Section title="Remembering things on your device">
                <p>
                    There is one choice: “Remember postcodes on this device”. It is off until you
                    press “Turn on”, and nothing is stored before then.
                </p>
                <p>
                    When it is on, your browser keeps the last 5 postcodes you check, each with the
                    date you checked it, in this browser’s storage. They are never sent to us.
                    Anyone using this device can see them.
                </p>
                <p>
                    An entry is kept at most 12 months, and older entries are dropped automatically.
                    “Clear” deletes the list and leaves the setting on. “Turn off” deletes the list
                    and the setting.
                </p>
                <p>
                    <strong>Why, and on what basis.</strong> To let you open a postcode again
                    without typing it. Storing the list on your device needs your consent under the
                    Privacy and Electronic Communications Regulations (PECR). Pressing “Turn on”
                    gives it, and “Turn off” withdraws it.
                </p>
            </Section>

            <Section title="Report a problem counts">
                <p>
                    When you choose a reason (“Wrong”, “Out of date” or “Missing something”) for a
                    fact, we add one to that day’s count for the fact’s source and topic, the
                    council where our data holds one, and the reason. There is no free text.
                </p>
                <p>
                    The postcode, any client key and your IP address are never stored. The counts
                    hold no row for each report and no time finer than the day.
                </p>
                <p>
                    Sending a report makes two requests to our app: one for the bot check and one
                    with the report. Each writes the log line that every request to our app writes:
                    the method, the route, the status, the time, how long it took and a random
                    request number. These lines hold no IP address and none of the report.
                </p>
                <p>
                    The counts are used only by us to see what needs checking and are never
                    published. Counts are not personal data once they are counted.
                </p>
                <p>
                    <strong>Why, and on what basis.</strong> To find facts that may be wrong, out of
                    date or missing, so they can be checked. Receiving a report is on legitimate
                    interests.
                </p>
                <p>
                    <strong>How long we keep it.</strong> Until our database exists, the counts are
                    kept only in the server’s memory and are lost when it restarts. Once they are in
                    a database, they are kept 90 days. A finished day’s counts are also written to
                    our app’s log, which is kept by size, not by date.
                </p>
            </Section>

            <Section title="The bot check">
                <p>
                    When you report a problem, your device works out an ALTCHA proof of work: a
                    small calculation that makes it costly for a program to send many reports. Our
                    own server sets and checks it, so no outside bot-check service is used. Like
                    every request, it passes through Cloudflare, described in “Hosting and
                    security”.
                </p>
                <p>The bot check sets no cookies and stores nothing on your device.</p>
                <p>
                    The site accepts at most 60 reports an hour in total. This is a starting value
                    and may change. To keep to it, our server keeps the time of each report that
                    passes the bot check for one hour, in its memory only, with nothing else about
                    the report. Cloudflare’s limit on requests from one IP address, described in
                    “Rate limits”, applies as well.
                </p>
                <p>
                    Our server keeps each proof it accepts until the proof expires, so the same
                    proof is not accepted twice. This list is kept only in the server’s memory and
                    is lost when it restarts.
                </p>
                <p>
                    <strong>Why, and on what basis.</strong> To stop one actor flooding the counts.
                    This is on legitimate interests.
                </p>
                <p>
                    <strong>How long we keep it.</strong> Each used proof is kept in the server’s
                    memory until it expires, and the time of each report for one hour.
                </p>
            </Section>

            <Section title="Rate limits">
                <p>
                    Cloudflare limits how many requests one IP address can send to our API: 60
                    requests in 10 seconds. These are starting values and may change.
                </p>
                <p>An IP address can be personal data.</p>
                <p>
                    <strong>Why, and on what basis.</strong> To block abuse and keep the site
                    available and secure. This is on legitimate interests.
                </p>
                <p>
                    <strong>How long we keep it.</strong> We keep no count ourselves. Cloudflare’s
                    own records are described in “Hosting and security”.
                </p>
            </Section>

            <Section title="Links to other sites">
                <p>
                    One link on a result carries your postcode to another site: “Open in Google
                    Maps”. Google will see this postcode. Nothing is sent until you choose the link.
                </p>
                <p>
                    The other links on a result, such as those to GOV.UK, Ofcom and UKradon, open
                    another site and carry no postcode. That site sees your visit once you follow
                    the link.
                </p>
                <p>
                    Every link opens in a new tab with no referrer, so the other site is not told
                    which page you came from. The other site’s own privacy notice applies to what it
                    receives. The links never pass through our logs.
                </p>
                <ArrowLink href="/about-the-data">About the data</ArrowLink>
            </Section>

            <Section title="Hosting and security">
                <p>These services take part when you visit:</p>
                <ul className="flex list-disc flex-col gap-1.5 pl-[22px]">
                    <li>
                        Cloudflare proxies every request to Vestagraph. It keeps its own request
                        analytics, which hold IP addresses and no postcodes, for about 31 days. We
                        never export or copy them. Cloudflare is a US company. Its customer data
                        processing agreement relies on the UK extension to the EU-US Data Privacy
                        Framework and, for UK data otherwise, on the EU standard clauses with the
                        ICO’s UK Addendum.
                    </li>
                    <li>
                        DigitalOcean runs our server in London. It is a US company. Its data
                        processing agreement relies on the Data Privacy Framework’s UK Extension,
                        then a UK addendum. It does not promise to keep data in London.
                    </li>
                    <li>
                        Caddy, the web server in front of our app, keeps no access log for
                        Vestagraph. Your IP address, the web address you asked for and the request
                        headers are removed from its error entries.
                    </li>
                    <li>
                        Our app never receives your IP address, because Caddy removes it first. Its
                        logs hold no postcode and no IP address.
                    </li>
                </ul>
                <p>
                    <strong>Why, and on what basis.</strong> To deliver the pages and keep the site
                    available and secure. This is on legitimate interests.
                </p>
                <p>
                    <strong>How long it is kept.</strong> Cloudflare keeps its analytics for about
                    31 days. Our app’s containers keep their logs by size, not by date: 3 files of
                    10 MB each, and the oldest lines are overwritten. Those logs hold no IP address
                    or postcode. Caddy’s own error log holds no IP address, web address or headers
                    and has no size limit yet.
                </p>
            </Section>

            <Section title="Your rights">
                <p>
                    You can ask for a copy of the data we hold about you, to have it corrected or
                    erased, or to have its use restricted. We answer without undue delay and at the
                    latest within one month. If a request is complex, the law may let us take
                    longer, and we would tell you.
                </p>
                <p>
                    You can withdraw your consent to “Remember postcodes on this device” at any time
                    by pressing “Turn off”, which deletes the list.
                </p>
                <p>
                    <strong>Your right to object.</strong> You can object to our use of your data,
                    because we use it on legitimate interests. We will stop unless we can show
                    compelling legitimate grounds that override your interests, rights and freedoms,
                    or the use is for legal claims. To object, email <Email />.
                </p>
                <p>
                    We hold almost nothing that identifies you, so we act on a request when you give
                    enough to find your data.
                </p>
                <p>We do not use your data for profiling.</p>
                <p>
                    You have the right to complain to the ICO, using{" "}
                    <a href={ICO} className={LINK}>
                        the ICO&apos;s complaint page
                    </a>
                    .
                </p>
            </Section>

            <Section title="Contact">
                <p>
                    You can contact us at <Email />.
                </p>
                <p>
                    <strong>Why, and on what basis.</strong> Answering a privacy request is on legal
                    obligation.
                </p>
                <Legal covers="the mail service that receives privacy@ email and how long request emails are kept" />
            </Section>
        </InnerPage>
    );
}
