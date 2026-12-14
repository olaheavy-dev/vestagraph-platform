import type { ReactNode } from "react";
import { ArrowLink } from "@/components/layout/ArrowLink";
import { LINKS } from "./content";

// The slim disclosure row of "Use in ChatGPT or Claude" (approved review 2026-12-12, #603): three native <details> holding the
// specification's full text for HOWTO-03 to HOWTO-20 and HOWTO-24, closed on arrival. A native disclosure works by keyboard and without
// script; an open one takes the row's full width, so its text reads at a comfortable measure and the order of the row stays the same.
// Sentences quoted in the specification are word for word; the others join the parts a scenario lists and are proposed wording for the
// founder's copy review. "Not known" lines stand where only testing can answer (rule 1).

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
    return (
        <details className="howto-disclosure">
            <summary className="howto-chip">
                <span>{title}</span>
                <svg
                    aria-hidden="true"
                    className="howto-chevron"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </summary>
            <div className="howto-disclosure-body">{children}</div>
        </details>
    );
}

function NotKnown({ children }: { children: ReactNode }) {
    return (
        <p className="howto-not-known">
            <strong>Not known:</strong> {children}
        </p>
    );
}

function Links({ items }: { items: readonly { href: string; label: string }[] }) {
    return (
        <div className="flex flex-wrap gap-x-6">
            {items.map((item) => (
                <ArrowLink key={item.href} href={item.href} external small>
                    {item.label}
                </ArrowLink>
            ))}
        </div>
    );
}

export function Disclosures() {
    return (
        <div className="howto-disclosures">
            <Disclosure title="What Vestagraph shares">
                <section aria-labelledby="howto-what-this-is">
                    <h3 id="howto-what-this-is">What this is</h3>
                    <p>
                        MCP, the Model Context Protocol, is the standard way an AI app connects to
                        an outside service. Connecting lets your own ChatGPT or Claude look up
                        public area and council facts, with their sources, while you chat.
                    </p>
                    <p>
                        Your own ChatGPT or Claude does the AI work, under its own terms;
                        Vestagraph’s server only returns sourced facts. You don’t need this to check
                        an area or a council on Vestagraph.
                    </p>
                </section>
                <section aria-labelledby="howto-gives">
                    <h3 id="howto-gives">What Vestagraph gives your assistant</h3>
                    <p>Public area data only, read only. No account and no keys.</p>
                    <p>
                        For a council: its published figures (population, council tax by band,
                        average rent and price, the affordability ratio, who rents and who owns,
                        connectivity), each with its source, edition and level.
                    </p>
                    <p>
                        The area card, a map of the nearest places, is an optional widget. Text
                        answers work in every app, because the tools return a readable result
                        without the widget.
                    </p>
                    <NotKnown>
                        whether the area card shows in ChatGPT for a server you add yourself.
                    </NotKnown>
                    <Links items={[LINKS.chatgptUi]} />
                    <NotKnown>
                        whether the area card shows in Claude for a connector added by address.
                    </NotKnown>
                    <Links items={[LINKS.interactiveTools, LINKS.fullerApps]} />
                    {/* HOWTO-08 names what the tools never do, so the verdict-word check skips it. */}
                    <p data-never-statement="">
                        The tools return no cost estimate, no listing and no ranking or verdict of a
                        place.
                    </p>
                    <p>
                        Vestagraph’s tools return only published figures, each with its source,
                        edition and level. Your assistant’s own wording is outside Vestagraph’s
                        control.
                    </p>
                </section>
            </Disclosure>
            <Disclosure title="What is kept (privacy)">
                <section aria-labelledby="howto-sees">
                    <h3 id="howto-sees">What your assistant app sees</h3>
                    <p id="howto-may-send">ChatGPT may send, with a tool call:</p>
                    <ul role="list" aria-label="What ChatGPT may send">
                        <li>an anonymised user ID</li>
                        <li>an anonymised conversation ID</li>
                        <li>an anonymised organisation ID, when there is one</li>
                        <li>
                            a coarse location hint (city, region, country, time zone, longitude,
                            latitude), which may be missing
                        </li>
                        <li>an optional device and app hint, which may be missing</li>
                        <li>the requested language</li>
                    </ul>
                    <Links items={[LINKS.pluginsReference]} />
                    <p>
                        Vestagraph does not put your postcode, place name or anything else you type
                        in its logs.
                    </p>
                    <p>
                        Location and the device hint are hints only and may be missing; Vestagraph
                        works the same without them.
                    </p>
                </section>
                <section aria-labelledby="howto-keeps">
                    <h3 id="howto-keeps">What Vestagraph keeps</h3>
                    <p>
                        Vestagraph reads these details only to add to anonymous daily totals by
                        tool, host, outcome, city, region, country and language (location and
                        language come from ChatGPT only), then drops them.
                    </p>
                    <p>
                        Nothing that identifies you is stored: no user, conversation or organisation
                        ID, no coordinates, no device hint.
                    </p>
                    <p>A count below 10 shows as “fewer than 10”.</p>
                    <p>
                        When a hidden count could be worked out from a total or another count, that
                        one is hidden too. This is checked automatically before any totals are
                        shown.
                    </p>
                    <h4>Claude</h4>
                    <p>
                        Anthropic’s documentation does not say what Claude sends with a tool call
                        beyond the request itself. Connections come from Anthropic’s cloud. Anything
                        Claude sends is dropped, not counted.
                    </p>
                    <Links items={[LINKS.claudeHelp]} />
                </section>
            </Disclosure>
            <Disclosure title="ChatGPT setting & plan notes">
                <section aria-labelledby="howto-setting">
                    <h3 id="howto-setting">Setting to know about: ChatGPT</h3>
                    <p>
                        OpenAI’s current documentation describes adding a server as a plugin. Its
                        text no longer mentions developer mode.
                    </p>
                    <Links items={[LINKS.addCustomServer, LINKS.developerMode]} />
                    <h4>What it means</h4>
                    <NotKnown>
                        whether developer mode still exists for an account, and what switching it on
                        changes. This has not been tested yet.
                    </NotKnown>
                    <h4>What you trade off</h4>
                    <p>
                        OpenAI says: “Only connect to MCP servers you trust.” Write actions need
                        confirmation by default. If you remember an approval for a conversation,
                        later write actions in it may run without asking. Vestagraph’s tools only
                        read.
                    </p>
                </section>
                <section aria-labelledby="howto-who-can-add">
                    <h3 id="howto-who-can-add">Who can add a server in ChatGPT</h3>
                    <p>
                        On Business, only admins and owners can create and publish. On Enterprise
                        and Edu, an admin can give selected members creation rights with the
                        permission “Create plugins with MCPs”, which is off by default in Enterprise
                        workspaces. This is read as a search summary and is still to be confirmed in
                        the real app.
                    </p>
                    <NotKnown>whether ChatGPT Free, Plus and Pro can add a server.</NotKnown>
                    <NotKnown>whether “No authentication” is offered on every plan.</NotKnown>
                </section>
            </Disclosure>
        </div>
    );
}
