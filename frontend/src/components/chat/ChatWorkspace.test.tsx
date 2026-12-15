import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import pilotTopicsJson from "@/lib/generated/pilot-topics.json";
import { resultView } from "@/lib/area/view";
import { sampleAnswer, samplePlaceName } from "@/lib/area/sample-answers";
import type { Found, TopicRegistry } from "@/lib/area/types";
import { CONSENT, COPY, PAUSE_LINES, type PauseKind } from "@/lib/chat/copy";
import type { Handover } from "@/lib/chat/handover";
import type { ChatEvent, ChatService, CheckOutcome, OutgoingMessage } from "@/lib/chat/service";
import { ChatWorkspace } from "./ChatWorkspace";

const registry = pilotTopicsJson as unknown as TopicRegistry;

function nb1(): Handover {
    const answer = sampleAnswer("NB1 4XY") as Found;
    return {
        view: resultView(answer, registry, { sample: true, placeName: samplePlaceName("NB1 4XY") }),
        from: "area",
    };
}

type Fake = ChatService & { checks: number; sent: OutgoingMessage[]; release: () => void };

/** A stand-in for the chat's server: fixed check outcomes and fixed replies; `hold` pauses a reply after its first event. */
function fakeService({
    arrival = [],
    checks = [{ ok: true }],
    replies = [],
    hold = false,
}: {
    arrival?: PauseKind[];
    checks?: CheckOutcome[];
    replies?: ChatEvent[][];
    hold?: boolean;
}): Fake {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    const fake: Fake = {
        connected: true,
        checks: 0,
        sent: [],
        release: () => release(),
        arrival: () => Promise.resolve(arrival),
        check: () => {
            const outcome = checks[Math.min(fake.checks, checks.length - 1)] ?? { ok: true };
            fake.checks += 1;
            return Promise.resolve(outcome);
        },
        send: async function* (message) {
            fake.sent.push(message);
            const reply = replies[fake.sent.length - 1] ?? [
                { type: "sentence", text: "Stand-in answer." },
                { type: "done", left: null },
            ];
            for (const [index, event] of reply.entries()) {
                yield event;
                if (hold && index === 0) await gate;
            }
        },
    };
    return fake;
}

const ANSWER = { selector: "p.chat-answer" };

const NEARBY: ChatEvent[] = [
    { type: "sentence", text: "First sentence from the tool result." },
    { type: "widget-loading", kind: "nearby" },
    {
        type: "widget",
        widget: {
            kind: "nearby",
            postcode: "NB1 4XY",
            sample: true,
            places: [
                { name: "Stand-in stop", display: "120 m", walking: "2 min walk" },
                { name: "Stand-in shop", display: null, walking: null },
            ],
            sources: ["NaPTAN (sample)"],
        },
    },
    { type: "sentence", text: "Second sentence." },
    { type: "done", left: 14 },
];

// A small stand-in for user-event (not in the lockfile): a click, and typing a value with an optional Enter at the end.
const userEvent = {
    setup: () => ({
        click: async (element: HTMLElement) => {
            await act(async () => {
                fireEvent.click(element);
            });
        },
        type: async (element: HTMLElement, text: string) => {
            const enter = text.endsWith("{Enter}");
            const value = (element as HTMLTextAreaElement).value + text.replace("{Enter}", "");
            await act(async () => {
                fireEvent.change(element, { target: { value } });
                if (enter) fireEvent.keyDown(element, { key: "Enter" });
            });
        },
    }),
};

/** "Agree and start chat", once the arrival check has answered (taps before it are ignored, WCHAT-123). */
async function readyAgree(): Promise<HTMLElement> {
    const button = screen.getByRole("button", { name: COPY.agree });
    await waitFor(() => expect(button).not.toHaveAttribute("aria-disabled"));
    return button;
}

async function agree(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await readyAgree());
    await waitFor(() => expect(screen.getByRole("textbox", { name: COPY.message })).toBeEnabled());
}

describe("ChatWorkspace: the consent card (WCHAT-06, WCHAT-112, WCHAT-162)", () => {
    it("test_firstState_showsTheApprovedCardWordForWord_andBlocksTheBoxAndStarts", async () => {
        render(<ChatWorkspace service={fakeService({})} initialHandover={nb1()} />);
        const card = screen.getByRole("region", { name: /Ask about NB1 4XY/ });
        expect(card).toHaveTextContent(CONSENT.answers);
        expect(card).toHaveTextContent(CONSENT.messages);
        expect(card).toHaveTextContent(
            `${CONSENT.withdrawBefore}${CONSENT.email}${CONSENT.withdrawAfter}${COPY.privacyLink}`,
        );
        expect(card).toHaveTextContent(CONSENT.limits);
        expect(screen.getByRole("textbox", { name: COPY.message })).toBeDisabled();
        for (const start of COPY.starts) {
            expect(screen.getByRole("button", { name: start })).toBeDisabled();
        }
        expect(screen.getByRole("heading", { level: 2, name: /Ask about NB1 4XY/ })).toHaveFocus();
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("test_noArea_titleNamesNoPostcode_andThePanelSaysWhatToAsk", () => {
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        expect(
            screen.getByRole("heading", { level: 2, name: /Ask about an area/ }),
        ).toBeInTheDocument();
        const panel = screen.getByRole("complementary", { name: "Area result" });
        expect(panel).toHaveTextContent(COPY.emptyTitle);
        expect(panel).toHaveTextContent(COPY.emptyText);
    });

    it("test_withArea_theSideRegionIsNamedAndQuotesTheResultView", () => {
        const handover = nb1();
        render(<ChatWorkspace service={fakeService({})} initialHandover={handover} />);
        const panel = screen.getByRole("complementary", { name: "Area result for NB1 4XY" });
        const { glance } = handover.view;
        expect(panel).toHaveTextContent(COPY.coverage(glance.coverageFound, glance.coverageTotal));
        expect(panel).toHaveTextContent(COPY.sampleTown);
        for (const topic of handover.view.topics) expect(panel).toHaveTextContent(topic.name);
        expect(within(panel).getByRole("link", { name: COPY.openFullAreaPage })).toHaveAttribute(
            "href",
            "/area",
        );
    });

    it("test_header_hasTheAiLabel_disclaimer_display_andNewChat (WCHAT-08, WCHAT-164)", () => {
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        const banner = screen.getByRole("banner");
        expect(banner).toHaveTextContent("AI");
        expect(banner).toHaveTextContent(COPY.aiLine);
        expect(within(banner).getByRole("link", { name: "Vestagraph home" })).toHaveAttribute(
            "href",
            "/",
        );
        expect(within(banner).getByRole("button", { name: /Display/ })).toBeInTheDocument();
        expect(within(banner).getByRole("button", { name: /New chat/ })).toBeInTheDocument();
        expect(screen.getByText(new RegExp(COPY.disclaimer))).toBeInTheDocument();
        const privacy = screen.getAllByRole("link", { name: COPY.privacyLinkName });
        expect(privacy.length).toBeGreaterThan(0);
        for (const link of privacy) {
            expect(link).toHaveAttribute("target", "_blank");
            expect(link).toHaveTextContent(COPY.privacyLink);
        }
        expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
    });

    it("test_skipLink_isThePagesFirstLink_andPointsAtMain", () => {
        const { container } = render(
            <ChatWorkspace service={fakeService({})} initialHandover={null} />,
        );
        const first = container.querySelector("a");
        expect(first).toHaveTextContent("Skip to main content");
        expect(first).toHaveAttribute("href", "#main");
        expect(container.querySelector("main#main")).not.toBeNull();
    });

    it("test_backToTheAreaResult_showsOnlyWithAHandover (WCHAT-161)", () => {
        const { unmount } = render(
            <ChatWorkspace service={fakeService({})} initialHandover={nb1()} />,
        );
        expect(screen.getByRole("button", { name: /Back to the area result/ })).toBeInTheDocument();
        unmount();
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        expect(screen.queryByRole("button", { name: /Back to the area result/ })).toBeNull();
    });
});

describe("ChatWorkspace: while the chat's server is not built", () => {
    it("test_unconnectedService_opensOnTheUnavailableLine_withNoCardNoCheck_andTheInDevelopmentMark (WCHAT-123)", async () => {
        render(<ChatWorkspace initialHandover={null} />);
        const card = screen.getByRole("region", { name: PAUSE_LINES.unavailable });
        expect(card).toHaveTextContent(PAUSE_LINES.unavailable);
        expect(card).toHaveTextContent(COPY.stillWorks);
        expect(within(card).getByText(COPY.inDevelopment)).toBeInTheDocument();
        expect(within(card).getByRole("link", { name: COPY.backToCheck })).toHaveAttribute(
            "href",
            "/area",
        );
        expect(screen.queryByRole("button", { name: COPY.agree })).toBeNull();
        expect(screen.queryByText(CONSENT.answers)).toBeNull();
        // Announced once, by its focused title, not also as an card (visual review P3-3).
        expect(screen.queryByRole("alert")).toBeNull();
        const box = screen.getByRole("textbox", { name: COPY.message });
        expect(box).toBeDisabled();
        expect(box).toHaveAttribute("placeholder", "");
        await waitFor(() =>
            expect(
                screen.getByRole("heading", { level: 2, name: PAUSE_LINES.unavailable }),
            ).toHaveFocus(),
        );
    });

    it("test_connectedService_showsNoInDevelopmentMark", () => {
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        expect(screen.queryByText(COPY.inDevelopment)).toBeNull();
    });

    it("test_newChat_isMarkedNotAvailable_untilTheChatIsOpen (review P3-7)", async () => {
        const user = userEvent.setup();
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        const newChat = screen.getByRole("button", { name: /New chat/ });
        expect(newChat).toHaveAttribute("aria-disabled", "true");
        await agree(user);
        expect(newChat).not.toHaveAttribute("aria-disabled");
    });
});

describe("ChatWorkspace: a service that fails is unavailable, never open (decision 0063, WCHAT-28)", () => {
    it("test_arrivalRejects_showsTheUnavailableLine", async () => {
        const service = fakeService({});
        service.arrival = () => Promise.reject(new Error("network"));
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await screen.findByRole("region", { name: PAUSE_LINES.unavailable });
        expect(screen.queryByRole("button", { name: COPY.agree })).toBeNull();
    });

    it("test_tapBeforeArrivalAnswers_runsNoCheck", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        let answer: (kinds: PauseKind[]) => void = () => {};
        service.arrival = () =>
            new Promise((resolve) => {
                answer = resolve;
            });
        render(<ChatWorkspace service={service} initialHandover={null} />);
        const button = screen.getByRole("button", { name: COPY.agree });
        expect(button).toHaveAttribute("aria-disabled", "true");
        await user.click(button);
        expect(service.checks).toBe(0);
        await act(async () => answer(["monthly"]));
        expect(await screen.findByText(PAUSE_LINES.monthly)).toBeInTheDocument();
        expect(service.checks).toBe(0);
    });

    it("test_checkRejects_showsTheUnavailableLine_notCheckingForever", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        service.check = () => Promise.reject(new Error("network"));
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await user.click(await readyAgree());
        await screen.findByRole("region", { name: PAUSE_LINES.unavailable });
        expect(screen.queryByText(COPY.checking)).toBeNull();
    });

    it("test_sendThrows_showsTheUnavailableLine_andKeepsTheMessage", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        service.send = async function* () {
            yield* [] as ChatEvent[];
            throw new Error("network");
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "Hi{Enter}");
        expect(await screen.findByRole("alert")).toHaveTextContent(PAUSE_LINES.unavailable);
        expect(box).toHaveValue("Hi");
        expect(document.querySelector("[data-chat-turn]")).toBeNull();
    });
});

describe("ChatWorkspace: a send that ends early (review round 2, N1)", () => {
    it("test_stop_whenTheServiceRejectsWithAbortError_showsNoUnavailableNotice", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        service.send = async function* (_message, signal) {
            yield { type: "sentence", text: "Part shown." } as ChatEvent;
            await gate;
            if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await screen.findByText("Part shown.", ANSWER);
        await user.click(screen.getByRole("button", { name: COPY.stop }));
        await act(async () => release());
        expect(screen.queryByText(PAUSE_LINES.unavailable)).toBeNull();
        expect(screen.queryByText(COPY.dropped)).toBeNull();
        expect(screen.getByText("Part shown.", ANSWER)).toBeInTheDocument();
    });

    it("test_throwAfterTheAnswerStarted_marksItDropped_withRetry (WCHAT-16)", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        service.send = async function* () {
            yield { type: "sentence", text: "Part shown." } as ChatEvent;
            throw new Error("network");
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        expect(await screen.findByText(COPY.dropped)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: COPY.retry })).toBeInTheDocument();
        expect(screen.getByText("Part shown.", ANSWER)).toBeInTheDocument();
        expect(screen.queryByText(PAUSE_LINES.unavailable)).toBeNull();
    });

    it("test_serviceThatThrowsAtOnce_isUnavailable_notOpen (review round 2, N4)", async () => {
        const service = fakeService({});
        service.arrival = () => {
            throw new Error("not async");
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        expect(await screen.findByText(PAUSE_LINES.unavailable)).toBeInTheDocument();
    });
});

describe("ChatWorkspace: one request at a time (Codex round 1)", () => {
    it("test_doubleEnter_beforeTheFirstEvent_sendsOnce_andSendIsOffWhilePending", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        let calls = 0;
        service.send = async function* () {
            calls += 1;
            await gate;
            yield { type: "sentence", text: "Only answer." } as ChatEvent;
            yield { type: "done", left: 14 } as ChatEvent;
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await act(async () => {
            fireEvent.change(box, { target: { value: "Hi" } });
        });
        await act(async () => {
            fireEvent.keyDown(box, { key: "Enter" });
            fireEvent.keyDown(box, { key: "Enter" });
        });
        expect(calls).toBe(1);
        expect(screen.getByRole("button", { name: COPY.send })).toBeDisabled();
        await act(async () => release());
        expect(await screen.findByText("Only answer.", ANSWER)).toBeInTheDocument();
        expect(calls).toBe(1);
    });

    it("test_waitingForTheFirstSentence_showsTheXsLoaderSilently_andWritesTheAnswerAfter (#625, WCHAT-62)", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        let release: () => void = () => {};
        service.send = async function* () {
            yield { type: "steps", steps: [{ label: "Looking up", state: "now" }] } as ChatEvent;
            await new Promise<void>((resolve) => (release = resolve));
            yield { type: "sentence", text: "Only answer." } as ChatEvent;
            yield { type: "done", left: 13 } as ChatEvent;
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        const loader = await waitFor(() => {
            const found = document.querySelector('[data-chat-turn="assistant"] .vg-loader');
            expect(found).not.toBeNull();
            return found!;
        });
        expect(loader).toHaveAttribute("data-size", "xs");
        expect(loader).toHaveTextContent(COPY.writing);
        // Silent: the composer's polite region is the one announcement.
        expect(loader).not.toHaveAttribute("role");
        expect(loader).not.toHaveAttribute("aria-live");
        await act(async () => release());
        expect(await screen.findByText("Only answer.", ANSWER)).toBeInTheDocument();
        expect(document.querySelector('[data-chat-turn="assistant"] .vg-loader')).toBeNull();
    });

    it("test_staleRequestFinishing_doesNotChangeTheCurrentAnswerOrAnnouncement", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        const gates: (() => void)[] = [];
        service.send = async function* (message) {
            yield { type: "sentence", text: `${message.text} one.` } as ChatEvent;
            await new Promise<void>((resolve) => gates.push(resolve));
            yield { type: "sentence", text: `${message.text} two.` } as ChatEvent;
            yield { type: "done", left: 13 } as ChatEvent;
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "A{Enter}");
        await screen.findByText("A one.", ANSWER);
        await user.click(screen.getByRole("button", { name: COPY.stop }));
        await user.type(box, "B{Enter}");
        await screen.findByText("B one.", ANSWER);
        const announcer = document.querySelector("[data-chat-announcer]");
        expect(announcer).toHaveTextContent(COPY.writing);
        // The stopped request A now finishes: it must not end B or announce A.
        await act(async () => gates[0]?.());
        expect(screen.getByRole("button", { name: COPY.stop })).toBeInTheDocument();
        expect(announcer).toHaveTextContent(COPY.writing);
        expect(screen.queryByText(/A two\./, ANSWER)).toBeNull();
        await act(async () => gates[1]?.());
        await waitFor(() => expect(announcer).toHaveTextContent("B one. B two."));
    });

    it("test_retryThatIsPaused_keepsThePartialAnswerAndItsQuestion", async () => {
        const user = userEvent.setup();
        const dropped: ChatEvent[] = [{ type: "sentence", text: "Part one." }, { type: "dropped" }];
        const paused: ChatEvent[] = [{ type: "paused", kinds: ["rate"] }];
        render(
            <ChatWorkspace
                service={fakeService({ replies: [dropped, paused] })}
                initialHandover={null}
            />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await user.click(await screen.findByRole("button", { name: COPY.retry }));
        expect(await screen.findByText(PAUSE_LINES.rate)).toBeInTheDocument();
        expect(screen.getByText("Part one.", ANSWER)).toBeInTheDocument();
        expect(document.querySelectorAll('[data-chat-turn="user"]')).toHaveLength(1);
        expect(screen.getByRole("button", { name: COPY.retry })).toBeInTheDocument();
    });
});

describe("ChatWorkspace: New chat while a re-check is pending (Codex round 2)", () => {
    it.each([
        ["passes", { ok: true }],
        ["fails", { ok: false, cause: "unavailable" }],
    ] as const)(
        "test_newChatDuringTheRecheck_whenTheStaleCheck%s_changesNothingInTheNewChat",
        async (_label, outcome) => {
            const user = userEvent.setup();
            const service = fakeService({});
            let finishCheck: (result: CheckOutcome) => void = () => {};
            let checks = 0;
            service.check = () => {
                checks += 1;
                // The consent check passes at once; the re-check before the 6th send waits.
                if (checks === 1) return Promise.resolve({ ok: true });
                return new Promise((resolve) => {
                    finishCheck = resolve;
                });
            };
            render(<ChatWorkspace service={service} initialHandover={null} />);
            await agree(user);
            const box = screen.getByRole("textbox", { name: COPY.message });
            for (let i = 1; i <= 5; i += 1) {
                await user.type(box, `Message ${i}{Enter}`);
                await waitFor(() => expect(service.sent).toHaveLength(i));
            }
            await user.type(box, "Discarded{Enter}");
            await waitFor(() => expect(checks).toBe(2));
            await user.click(screen.getByRole("button", { name: /New chat/ }));
            await user.click(
                within(await screen.findByRole("alertdialog")).getByRole("button", {
                    name: COPY.startNewChat,
                }),
            );
            await act(async () => finishCheck(outcome));
            // The stale request neither sends its question nor pauses the new chat.
            expect(service.sent).toHaveLength(5);
            expect(document.querySelector("[data-chat-turn]")).toBeNull();
            expect(screen.queryByText(PAUSE_LINES.unavailable)).toBeNull();
            expect(box).toBeEnabled();
            // The new chat still sends.
            await user.type(box, "Fresh{Enter}");
            // Still the 6th counted send, so its own re-check runs first.
            await waitFor(() => expect(checks).toBe(3));
            await act(async () => finishCheck({ ok: true }));
            await waitFor(() => expect(service.sent.at(-1)?.text).toBe("Fresh"));
        },
    );
});

describe("ChatWorkspace: the visitor's own text is never erased by a reply (Codex round 3)", () => {
    it("test_textTypedWhileTheReplyIsPending_isKeptWhenTheAnswerArrives", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        service.send = async function* () {
            await gate;
            yield { type: "sentence", text: "The answer." } as ChatEvent;
            yield { type: "done", left: 14 } as ChatEvent;
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "First question{Enter}");
        await act(async () => {
            fireEvent.change(box, { target: { value: "Next question" } });
        });
        await act(async () => release());
        await screen.findByText("The answer.", ANSWER);
        expect(box).toHaveValue("Next question");
    });

    it("test_sentTextLeftUnchanged_isClearedWhenTheAnswerArrives", async () => {
        const user = userEvent.setup();
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "Hi{Enter}");
        await screen.findByText("Stand-in answer.", ANSWER);
        expect(box).toHaveValue("");
    });

    it("test_suggestedStart_keepsTheTextAlreadyInTheBox", async () => {
        const user = userEvent.setup();
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await act(async () => {
            fireEvent.change(box, { target: { value: "My own draft" } });
        });
        await user.click(screen.getByRole("button", { name: COPY.starts[1] }));
        await screen.findByText("Stand-in answer.", ANSWER);
        expect(box).toHaveValue("My own draft");
    });
});

describe("ChatWorkspace: the tap and the check (WCHAT-113 to WCHAT-117, WCHAT-163)", () => {
    it("test_tap_runsOneCheck_opensTheChat_andFocusesTheBox", async () => {
        const user = userEvent.setup();
        const service = fakeService({});
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        expect(service.checks).toBe(1);
        // Focus moves on the next frame, once the box is enabled.
        await waitFor(() =>
            expect(screen.getByRole("textbox", { name: COPY.message })).toHaveFocus(),
        );
        for (const start of COPY.starts)
            expect(screen.getByRole("button", { name: start })).toBeEnabled();
    });

    it("test_dock_isPinnedOnlyOnceTheChatIsOpen", async () => {
        const user = userEvent.setup();
        render(<ChatWorkspace service={fakeService({})} initialHandover={null} />);
        const dock = document.querySelector(".chat-dock");
        expect(dock).not.toHaveAttribute("data-pinned");
        await agree(user);
        expect(dock).toHaveAttribute("data-pinned");
    });

    it("test_doubleTap_whileChecking_makesOneCheck", async () => {
        const user = userEvent.setup();
        let resolve: (outcome: CheckOutcome) => void = () => {};
        const service = fakeService({});
        let calls = 0;
        service.check = () => {
            calls += 1;
            return new Promise((r) => {
                resolve = r;
            });
        };
        render(<ChatWorkspace service={service} initialHandover={null} />);
        const button = await readyAgree();
        await user.click(button);
        expect(button).toHaveTextContent(COPY.checking);
        expect(button).toHaveAttribute("aria-disabled", "true");
        const status = document.querySelector("[role=status].sr-only");
        expect(status).toHaveTextContent(COPY.checking);
        await user.click(button);
        expect(calls).toBe(1);
        await act(async () => resolve({ ok: true }));
        await waitFor(() =>
            expect(screen.getByRole("textbox", { name: COPY.message })).toBeEnabled(),
        );
        expect(status).toHaveTextContent("");
    });

    it.each([
        ["timeout", COPY.tookTooLong],
        ["no-crypto", COPY.noCrypto],
    ] as const)("test_failedCheck_%s_showsTryAgainWithTheCause", async (cause, text) => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({ checks: [{ ok: false, cause }] })}
                initialHandover={null}
            />,
        );
        await user.click(await readyAgree());
        expect(await screen.findByRole("button", { name: COPY.tryAgain })).toBeInTheDocument();
        expect(screen.getAllByText(text).length).toBeGreaterThan(0);
        expect(screen.getByRole("textbox", { name: COPY.message })).toBeDisabled();
    });

    it("test_checkCannotRun_failsClosedWithTheUnavailableLine_andFocusGoesToIt (WCHAT-28, WCHAT-163)", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({ checks: [{ ok: false, cause: "unavailable" }] })}
                initialHandover={null}
            />,
        );
        await user.click(await readyAgree());
        const card = await screen.findByRole("region", { name: PAUSE_LINES.unavailable });
        await waitFor(() => expect(within(card).getByRole("heading", { level: 2 })).toHaveFocus());
        expect(screen.getByRole("textbox", { name: COPY.message })).toHaveAttribute(
            "placeholder",
            "",
        );
        expect(card).toHaveTextContent(PAUSE_LINES.unavailable);
        expect(within(card).getByRole("link", { name: COPY.backToCheck })).toHaveAttribute(
            "href",
            "/area",
        );
        expect(screen.getByRole("textbox", { name: COPY.message })).toBeDisabled();
    });

    it.each(["monthly", "daily", "own", "unavailable"] as const)(
        "test_arrivingWhilePaused_%s_showsTheLineInPlaceOfTheCard_withNoCheck (WCHAT-123)",
        async (kind) => {
            const service = fakeService({ arrival: [kind] });
            render(<ChatWorkspace service={service} initialHandover={null} />);
            expect(await screen.findByText(PAUSE_LINES[kind])).toBeInTheDocument();
            expect(screen.queryByRole("button", { name: COPY.agree })).toBeNull();
            expect(service.checks).toBe(0);
        },
    );

    it("test_arriving_twoPauses_showsOnlyTheFirstLine", async () => {
        render(
            <ChatWorkspace
                service={fakeService({ arrival: ["own", "monthly"] })}
                initialHandover={null}
            />,
        );
        expect(await screen.findByText(PAUSE_LINES.monthly)).toBeInTheDocument();
        expect(screen.queryByText(PAUSE_LINES.own)).toBeNull();
    });
});

describe("ChatWorkspace: answers (WCHAT-09 to WCHAT-13, WCHAT-15, WCHAT-62, WCHAT-90)", () => {
    it("test_answer_streamsSentences_drawsTheWidgetFromTheToolResult_andAnnouncesOnce", async () => {
        const user = userEvent.setup();
        const service = fakeService({ replies: [NEARBY] });
        render(<ChatWorkspace service={service} initialHandover={nb1()} />);
        await agree(user);
        await user.type(
            screen.getByRole("textbox", { name: COPY.message }),
            "What is nearby?{Enter}",
        );
        const widget = await screen.findByRole("region", { name: "Nearby places, NB1 4XY" });
        expect(widget).toHaveTextContent("120 m");
        expect(widget).toHaveTextContent("(2 min walk)");
        expect(widget).toHaveTextContent("Not known");
        expect(widget).toHaveTextContent(COPY.sampleData);
        expect(widget).toHaveTextContent("NaPTAN (sample)");
        expect(widget.querySelector("[role=progressbar], meter, progress")).toBeNull();
        expect(
            screen.getByText("First sentence from the tool result. Second sentence.", ANSWER),
        ).toBeInTheDocument();
        const announcer = document.querySelector("[data-chat-announcer]");
        await waitFor(() =>
            expect(announcer).toHaveTextContent(
                "First sentence from the tool result. Second sentence.",
            ),
        );
        expect(service.sent[0]?.receipt.statementVersion).toBe(1);
        expect(service.sent[0]?.postcode).toBe("NB1 4XY");
        expect(screen.getByText(COPY.leftOf(14))).toBeInTheDocument();
    });

    it("test_whileStreaming_StopKeepsThePartShown_andTheBoxIsReady", async () => {
        const user = userEvent.setup();
        const service = fakeService({ replies: [NEARBY], hold: true });
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        expect(
            await screen.findByText("First sentence from the tool result.", ANSWER),
        ).toBeInTheDocument();
        expect(document.querySelector("[data-chat-announcer]")).toHaveTextContent(COPY.writing);
        await user.click(screen.getByRole("button", { name: COPY.stop }));
        expect(screen.getByRole("button", { name: COPY.send })).toBeInTheDocument();
        act(() => service.release());
        await waitFor(() => expect(screen.queryByText(/Second sentence/, ANSWER)).toBeNull());
        expect(
            screen.getByText("First sentence from the tool result.", ANSWER),
        ).toBeInTheDocument();
    });

    it("test_skeleton_isShownWhileTheWidgetLoads_withNoSpinner", async () => {
        const user = userEvent.setup();
        const reply: ChatEvent[] = [
            { type: "widget-loading", kind: "nearby" },
            { type: "done", left: null },
        ];
        render(
            <ChatWorkspace
                service={fakeService({ replies: [reply], hold: true })}
                initialHandover={null}
            />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await waitFor(() => expect(document.querySelector("[data-chat-skeleton]")).not.toBeNull());
        expect(document.querySelector("[role=progressbar]")).toBeNull();
    });

    it("test_guardStopped_endsWithTheNotice", async () => {
        const user = userEvent.setup();
        const reply: ChatEvent[] = [
            { type: "sentence", text: "A fine sentence." },
            { type: "guard-stopped" },
            { type: "done", left: null },
        ];
        render(
            <ChatWorkspace service={fakeService({ replies: [reply] })} initialHandover={null} />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        expect(await screen.findByText(COPY.guardStopped)).toBeInTheDocument();
    });

    it("test_dropped_keepsThePart_andOffersRetry (WCHAT-16)", async () => {
        const user = userEvent.setup();
        const reply: ChatEvent[] = [{ type: "sentence", text: "Part one." }, { type: "dropped" }];
        const again: ChatEvent[] = [
            { type: "sentence", text: "Whole answer." },
            { type: "done", left: 13 },
        ];
        const service = fakeService({ replies: [reply, again] });
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        expect(await screen.findByText(COPY.dropped)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: COPY.retry }));
        await waitFor(() => expect(service.sent).toHaveLength(2));
        expect(service.sent[1]?.text).toBe("Hi");
        // In place: the dropped answer and its question are replaced, not repeated (review P3-4).
        expect(await screen.findByText("Whole answer.", ANSWER)).toBeInTheDocument();
        expect(document.querySelectorAll('[data-chat-turn="user"]')).toHaveLength(1);
        expect(screen.queryByText("Part one.", ANSWER)).toBeNull();
    });

    it("test_retry_showsOnlyOnTheLastAnswer (review P3-4)", async () => {
        const user = userEvent.setup();
        const dropped: ChatEvent[] = [{ type: "sentence", text: "Part one." }, { type: "dropped" }];
        const next: ChatEvent[] = [
            { type: "sentence", text: "Next answer." },
            { type: "done", left: 13 },
        ];
        render(
            <ChatWorkspace
                service={fakeService({ replies: [dropped, next] })}
                initialHandover={null}
            />,
        );
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "First{Enter}");
        expect(await screen.findByRole("button", { name: COPY.retry })).toBeInTheDocument();
        await user.type(box, "Second{Enter}");
        await screen.findByText("Next answer.", ANSWER);
        expect(screen.queryByRole("button", { name: COPY.retry })).toBeNull();
    });

    it("test_loneDone_addsNoEmptyAnswer (WCHAT-62)", async () => {
        const user = userEvent.setup();
        const service = fakeService({ replies: [[{ type: "done", left: 14 }]] });
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await waitFor(() => expect(service.sent).toHaveLength(1));
        expect(document.querySelector('[data-chat-turn="assistant"]')).toBeNull();
    });

    it("test_nearbyWidget_drawsEachPlacesBarFromTheServer_andNoneWhereItSendsNone (DA-48, #638)", async () => {
        const user = userEvent.setup();
        const withBars: ChatEvent[] = NEARBY.map((event) =>
            event.type === "widget" && "places" in event.widget
                ? {
                      type: "widget",
                      widget: {
                          ...event.widget,
                          places: [
                              { name: "Far stop", display: "400 m", walking: null, bar: 100 },
                              { name: "Here stop", display: "0 m", walking: null, bar: 0 },
                              { name: "No distance", display: null, walking: null, bar: null },
                              { name: "Old payload", display: "50 m", walking: null },
                          ],
                      },
                  }
                : event,
        );
        render(
            <ChatWorkspace service={fakeService({ replies: [withBars] })} initialHandover={null} />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await screen.findByRole("region", { name: "Nearby places, NB1 4XY" });
        const bars = [...document.querySelectorAll("[data-chat-widget] [data-distance-bar]")];
        // The server's percent, drawn as sent; a real 0 keeps the minimum mark; null or no field draws no bar (rule 7).
        expect(bars.map((bar) => bar.getAttribute("data-distance-bar"))).toEqual(["100", "0"]);
        expect(bars[0]).toHaveAttribute("aria-hidden", "true");
        // The track uses a token the chat page loads (chat.css uses it for the widget rows), not the area page's atlas token (P2-1).
        expect(bars[0]).toHaveClass("bg-(--color-land-sheet-divider)");
        expect(bars[0]).not.toHaveClass("bg-(--atlas-linen-edge)");
        expect(bars[0]?.querySelector("[data-bar-fill]")).toHaveStyle({ width: "100%" });
        expect(bars[1]?.querySelector("[data-bar-fill]")).toHaveAttribute("data-minimum-mark");
    });

    it("test_twoNearbyWidgetsForOnePostcode_haveTheirOwnHeadingIds (review P2-6)", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({ replies: [NEARBY, NEARBY] })}
                initialHandover={null}
            />,
        );
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "One{Enter}");
        await screen.findAllByRole("region", { name: "Nearby places, NB1 4XY" });
        await user.type(box, "Two{Enter}");
        await waitFor(() =>
            expect(screen.getAllByRole("region", { name: "Nearby places, NB1 4XY" })).toHaveLength(
                2,
            ),
        );
        const ids = [...document.querySelectorAll("[data-chat-widget] h3")].map((h) => h.id);
        expect(new Set(ids).size).toBe(2);
    });

    it("test_oneLeft_saysTheApprovedLine (WCHAT-23)", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({
                    replies: [
                        [
                            { type: "sentence", text: "A." },
                            { type: "done", left: 1 },
                        ],
                    ],
                })}
                initialHandover={null}
            />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        expect(await screen.findByText(COPY.oneLeft)).toBeInTheDocument();
    });
});

describe("ChatWorkspace: limits and re-checks (WCHAT-24, WCHAT-72, WCHAT-120, WCHAT-121, WCHAT-127)", () => {
    it("test_pauseMidConversation_keepsTheMessageInTheBox", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({ replies: [[{ type: "paused", kinds: ["daily", "own"] }]] })}
                initialHandover={null}
            />,
        );
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        await user.type(box, "Keep me{Enter}");
        expect(await screen.findByText(PAUSE_LINES.daily)).toBeInTheDocument();
        expect(screen.queryByText(PAUSE_LINES.own)).toBeNull();
        expect(box).toHaveValue("Keep me");
        expect(box).toBeDisabled();
    });

    it("test_turnLimit_offersNewChat_whichClearsAndReopensTheBox", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace
                service={fakeService({ replies: [[{ type: "paused", kinds: ["turn"] }]] })}
                initialHandover={null}
            />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        const notice = await screen.findByText(PAUSE_LINES.turn);
        await user.click(
            within(notice.parentElement as HTMLElement).getByRole("button", { name: COPY.newChat }),
        );
        expect(screen.queryByText(PAUSE_LINES.turn)).toBeNull();
        expect(screen.getByRole("textbox", { name: COPY.message })).toBeEnabled();
    });

    it("test_recheck_runsBeforeThe6thSend_andAFailKeepsTheMessage", async () => {
        const user = userEvent.setup();
        const service = fakeService({ checks: [{ ok: true }, { ok: false, cause: "timeout" }] });
        render(<ChatWorkspace service={service} initialHandover={null} />);
        await agree(user);
        const box = screen.getByRole("textbox", { name: COPY.message });
        for (let i = 1; i <= 5; i += 1) {
            await user.type(box, `Message ${i}{Enter}`);
            await waitFor(() => expect(service.sent).toHaveLength(i));
        }
        expect(service.checks).toBe(1);
        await user.type(box, "Message 6{Enter}");
        expect(await screen.findByRole("button", { name: COPY.tryAgain })).toBeInTheDocument();
        expect(service.checks).toBe(2);
        expect(service.sent).toHaveLength(5);
        expect(box).toHaveValue("Message 6");
    });
});

describe("ChatWorkspace: New chat, the sheet and storage (WCHAT-04, WCHAT-05, WCHAT-75, WCHAT-158)", () => {
    it("test_newChat_withAnAnswer_asksFirst_andCancelKeepsTheConversation", async () => {
        const user = userEvent.setup();
        render(
            <ChatWorkspace service={fakeService({ replies: [NEARBY] })} initialHandover={nb1()} />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await screen.findByText(/Second sentence/, ANSWER);
        await user.click(screen.getByRole("button", { name: /New chat/ }));
        const dialog = await screen.findByRole("alertdialog");
        expect(dialog).toHaveTextContent(COPY.newChatQuestion);
        await user.click(within(dialog).getByRole("button", { name: COPY.cancel }));
        expect(screen.getByText(/Second sentence/, ANSWER)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /New chat/ }));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: COPY.startNewChat,
            }),
        );
        expect(screen.queryByText(/Second sentence/, ANSWER)).toBeNull();
        expect(
            screen.getByRole("complementary", { name: "Area result for NB1 4XY" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: COPY.agree })).toBeNull();
    });

    it("test_phone_openFullResult_opensAModalSheet_andClosingReturnsFocus", async () => {
        const user = userEvent.setup();
        vi.stubGlobal(
            "matchMedia",
            (query: string) =>
                ({
                    matches: false,
                    media: query,
                    addEventListener: () => {},
                    removeEventListener: () => {},
                }) as unknown as MediaQueryList,
        );
        try {
            render(<ChatWorkspace service={fakeService({})} initialHandover={nb1()} />);
            const opener = screen.getByRole("button", { name: COPY.openFullResult });
            await user.click(opener);
            const sheet = await screen.findByRole("dialog", { name: "Area result for NB1 4XY" });
            expect(within(sheet).getByRole("heading", { name: "NB1 4XY" })).toBeInTheDocument();
            // Focus moves inside the sheet (WCHAT-04).
            await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
            await user.click(within(sheet).getByRole("button", { name: "Close" }));
            await waitFor(() => expect(opener).toHaveFocus());
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it("test_nothingIsWrittenToBrowserStorage", async () => {
        const user = userEvent.setup();
        const setItem = vi.spyOn(Storage.prototype, "setItem");
        render(
            <ChatWorkspace service={fakeService({ replies: [NEARBY] })} initialHandover={nb1()} />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await screen.findByText(/Second sentence/, ANSWER);
        expect(setItem).not.toHaveBeenCalled();
        expect(document.cookie).toBe("");
        setItem.mockRestore();
    });

    it("test_print_marksOnlyThatAnswerWhileTheDialogIsOpen_thenClearsIt (WCHAT-89)", async () => {
        const user = userEvent.setup();
        let markedDuringPrint: string | null = "not called";
        const print = vi.spyOn(window, "print").mockImplementation(() => {
            markedDuringPrint =
                document.querySelector("[data-printing]")?.getAttribute("data-chat-turn") ?? null;
        });
        render(
            <ChatWorkspace service={fakeService({ replies: [NEARBY] })} initialHandover={nb1()} />,
        );
        await agree(user);
        await user.type(screen.getByRole("textbox", { name: COPY.message }), "Hi{Enter}");
        await screen.findByText(/Second sentence/, ANSWER);
        await user.click(screen.getByRole("button", { name: COPY.print }));
        expect(print).toHaveBeenCalledTimes(1);
        expect(markedDuringPrint).toBe("assistant");
        expect(document.querySelector("[data-printing]")).toBeNull();
        print.mockRestore();
    });

    it("test_ourWords_onThePage_useNoVerdictWord (rule 4)", () => {
        render(<ChatWorkspace service={fakeService({})} initialHandover={nb1()} />);
        const ours = document.querySelector(".chat-app")?.textContent?.toLowerCase() ?? "";
        for (const word of ["good", "bad", "safe", "verified", "approved", "recommended"]) {
            expect(ours).not.toMatch(new RegExp(`\\b${word}\\b`));
        }
    });
});
