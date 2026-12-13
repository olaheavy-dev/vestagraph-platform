import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CONSENT, COPY, PAUSE_LINES, STATEMENT_VERSION } from "./copy";

// The approved wording is checked against the specification file itself, so a changed word in either place fails here (the
// founder's copy review of 21 Nov 2026; chat.feature's header: "The build may change a word only through a new copy review").
const FEATURE = readFileSync(join(__dirname, "../../../../docs/specs/pilot/chat.feature"), "utf8");

describe("the chat's approved wording", () => {
    it("test_consent_everySentence_isQuotedWordForWordInWchat112", () => {
        const scenario = FEATURE.slice(FEATURE.indexOf("Scenario: WCHAT-112"));
        for (const sentence of [
            CONSENT.title("NB1 4XY"),
            CONSENT.answers,
            CONSENT.messages,
            `${CONSENT.withdrawBefore}privacy@vestagraph.co.uk${CONSENT.withdrawAfter}${COPY.privacyLink}`,
            CONSENT.limits,
        ]) {
            expect(scenario).toContain(`"${sentence}"`);
        }
        expect(CONSENT.email).toBe("privacy@vestagraph.co.uk");
    });

    it("test_disclaimer_isWchat08sTextWithThePrivacyLink", () => {
        expect(FEATURE).toContain(`"${COPY.disclaimer} ${COPY.privacyLink}"`);
    });

    it("test_pauseLines_areTheSpecifiedLines", () => {
        expect(FEATURE).toContain(`"${PAUSE_LINES.unavailable}"`);
        expect(FEATURE).toContain(`"${PAUSE_LINES.monthly}"`);
        expect(FEATURE).toContain(`"${PAUSE_LINES.daily}"`);
        expect(FEATURE).toContain(`"${PAUSE_LINES.own}"`);
        expect(FEATURE).toContain(`"${PAUSE_LINES.rate}"`);
        expect(FEATURE).toContain(`"${PAUSE_LINES.turn}"`);
    });

    it("test_fixedLabels_areQuotedInTheSpecification", () => {
        for (const text of [
            COPY.aiLine,
            COPY.agree,
            COPY.checking,
            COPY.tryAgain,
            COPY.tookTooLong,
            COPY.noCrypto,
            COPY.needsJavaScript,
            COPY.backToCheck,
            COPY.backToResult,
            COPY.newChatQuestion,
            COPY.startNewChat,
            COPY.guardStopped,
            COPY.oneLeft,
            COPY.phonePlaceholder,
            COPY.privacyLinkName,
            COPY.writing,
        ]) {
            expect(FEATURE, text).toContain(text);
        }
    });

    it("test_statementVersion_isAWholeNumberStartingAt1", () => {
        expect(Number.isInteger(STATEMENT_VERSION)).toBe(true);
        expect(STATEMENT_VERSION).toBeGreaterThanOrEqual(1);
    });

    it("test_ourWording_neverUsesAVerdictWord", () => {
        const all = JSON.stringify({ ...COPY, ...PAUSE_LINES }) + CONSENT.title("NB1 4XY");
        for (const word of ["good", "bad", "safe", "verified", "approved", "recommended"]) {
            expect(all.toLowerCase()).not.toMatch(new RegExp(`\\b${word}\\b`));
        }
    });
});
