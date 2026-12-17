// The chat page's words. Every line marked "approved" is quoted word for word from docs/specs/pilot/chat.feature (the founder's
// copy reviews of 18 and 21 Nov 2026); copy.test.ts reads that file and fails if a word drifts. Lines marked "review" come from the
// approved design review's renders (docs/reviews/2026-12-12-chat-review.md, FE-111); lines marked "new" have no approved source yet
// and are listed for the founder's copy review in the pull request. Nothing here judges an area (rule 4).

/** The consent statement's version: a whole number from 1, raised whenever the card's words change (WCHAT-113). */
export const STATEMENT_VERSION = 1;

/** The consent card, approved (WCHAT-112). The email is a link inside the withdraw sentence, so that sentence is split around it. */
export const CONSENT = {
    title: (postcode: string) => `Ask about ${postcode}`,
    /** new: the card's title with no area loaded; WCHAT-154 only says it names no postcode. */
    titleNoArea: "Ask about an area",
    answers: "Answers come from official sources, written by AI (Anthropic's Claude).",
    messages:
        "Your messages, including any health or personal details you type, go to Claude, Anthropic's AI. Anthropic deletes them within 30 days (flagged content up to 2 years). Vestagraph keeps them 14 days to fix problems.",
    withdrawBefore:
        "Please don't share personal or health details. You can withdraw: stop, and email ",
    email: "privacy@vestagraph.co.uk",
    withdrawAfter: " and we'll delete what we can find. ",
    limits: "15 messages a day. A comparison uses up to 3.",
} as const;

/** The pause and refusal lines, approved (design section 3; WCHAT-24, 27, 28, 29, 72, 124). */
export const PAUSE_LINES = {
    unavailable: "Chat unavailable right now",
    monthly: "Chat is paused for this month, the area check still works.",
    daily: "The chat has reached today's limit for everyone and is paused until midnight. The area check still works.",
    own: "Chat is paused for today, the area check still works",
    rate: "Too many questions just now · Try again in a few minutes",
    turn: "This chat has reached its limit",
} as const;

export type PauseKind = keyof typeof PAUSE_LINES;

export const COPY = {
    /** approved (FE-13, WCHAT-08). */
    aiLine: "Answers are written by AI from the sources below",
    /** approved (WCHAT-08). */
    disclaimer:
        "Messages are kept 14 days to fix problems. Please don't share personal or health details.",
    /** approved (WCHAT-164): the visible text, and the accessible name. */
    privacyLink: "Privacy notice ↗",
    privacyLinkName: "Privacy notice, opens in a new tab",
    /** approved (WCHAT-112 to WCHAT-117). */
    agree: "Agree and start chat",
    checking: "Checking…",
    tryAgain: "Try again",
    tookTooLong: "Took too long",
    noCrypto: "This browser can't run the check",
    /** approved (WCHAT-118). */
    needsJavaScript: "The chat needs JavaScript",
    backToCheck: "Back to the area check",
    /** approved (WCHAT-161). */
    backToResult: "Back to the area result",
    /** approved (WCHAT-158). */
    newChatQuestion: "Start a new chat? This one isn't kept.",
    startNewChat: "Start new chat",
    cancel: "Cancel",
    newChat: "New chat",
    /** approved (WCHAT-10). */
    guardStopped: "Couldn't answer that one · Try asking another way",
    /** approved (FE-55, WCHAT-23). */
    oneLeft: "1 message left today",
    /** approved (WCHAT-152): the phone's placeholder, also used with no area loaded. */
    phonePlaceholder: "Ask about a postcode…",
    /** approved (WCHAT-62). */
    writing: "Writing…",
    /** approved (WCHAT-04, WCHAT-86, WCHAT-89). */
    openFullResult: "Open full result",
    compareWith: "Compare with…",
    comparing: "Comparing…",
    print: "Print",
    stop: "Stop",
    retry: "Retry",
    send: "Send",
    /** approved on the landing (HeroLinks, the v2 review's status pill): the chat's server is not built yet. */
    inDevelopment: "In development",
    /** review (renders). */
    assistant: "Vestagraph assistant",
    consentPlaceholder: "Tap Agree and start chat above to begin",
    tabOnly: "Chat stays in this tab only. Nothing is saved on your device.",
    noHistory: "No history stored",
    leftOf: (left: number) => `${left} of 15 messages left today. A comparison uses up to 3.`,
    areaPlaceholder: (postcode: string) => `Ask about ${postcode} or another area in England…`,
    openFullAreaPage: "Open full area page",
    sampleData: "Sample data",
    starts: [
        "Compare with another area",
        "What does flood data show?",
        "Summarise broadband & council tax",
    ],
    /**
     * new: the empty panel (WCHAT-154 asks for a state that says what to ask, not its words). It promises only what the page can do
     * today: an area handed over from its result shows here. Filling the panel from the chat (WCHAT-88) waits for the server task.
     */
    emptyTitle: "No area loaded yet",
    emptyText:
        "Ask about a postcode in England, for example what is within a short walk. An area you open the chat from shows here.",
    /** new: WCHAT-16 names a notice but not its words. */
    dropped: "The connection dropped. The part already shown stays.",
    /** new: the reassurance under "Chat unavailable right now" (WCHAT-91 asks for one); it reuses the daily line's approved sentence. */
    stillWorks: "The area check still works.",
    /** new: the panel's coverage line, in the area page's own words (the render's "15 of 15 covered" differs). */
    coverage: (found: number, total: number) => `${found} of ${total} topics returned facts`,
    sampleTown: "Sample data: a made-up town",
    sources: "Sources:",
    /** new: the visually hidden heading of the conversation. */
    conversation: "Conversation",
    message: "Message",
} as const;
