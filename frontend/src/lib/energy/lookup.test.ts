import { lookupCertificate, TEST_REGISTER_NUMBERS } from "./lookup";

// What the lookup answers while the register is not connected (ENERGY-13): the sample certificates from energy-certificate-result.json,
// and "samples-only" for any other number (FE-114), because nobody asked the register: never "not found" or "unavailable", which would
// claim it was asked.
describe("lookupCertificate", () => {
    const env = { ...process.env };
    afterEach(() => {
        process.env = { ...env };
    });

    it("test_lookupCertificate_currentSample_isShownAsSampleData", async () => {
        const result = await lookupCertificate("0000-0000-0000-0000-0001");
        expect(result.kind).toBe("shown");
        if (result.kind !== "shown") return;
        expect(result.sample).toBe(true);
        expect(result.certificate.number).toBe("0000-0000-0000-0000-0001");
    });

    it.each([
        ["0000-0000-0000-0000-0005", "not-domestic"],
        ["0000-0000-0000-0000-0006", "not-yet-covered"],
        ["0000-0000-0000-0000-0007", "shown"],
    ])("test_lookupCertificate_sample_%s_hasOutcome_%s", async (number, kind) => {
        expect((await lookupCertificate(number)).kind).toBe(kind);
    });

    it("test_lookupCertificate_otherNumberWhileNotConnected_isSamplesOnly_notNotFoundOrUnavailable", async () => {
        expect((await lookupCertificate("1234-5678-9012-3456-7890")).kind).toBe("samples-only");
        expect((await lookupCertificate(TEST_REGISTER_NUMBERS.notFound)).kind).toBe("samples-only");
    });

    it("test_lookupCertificate_testRegisterOn_answersItsReservedNumbers", async () => {
        process.env.VESTAGRAPH_ENERGY_TEST_REGISTER = "on";
        expect((await lookupCertificate(TEST_REGISTER_NUMBERS.notFound)).kind).toBe("not-found");
        expect((await lookupCertificate(TEST_REGISTER_NUMBERS.unavailable)).kind).toBe(
            "unavailable",
        );
        expect((await lookupCertificate(TEST_REGISTER_NUMBERS.overLimit)).kind).toBe("unavailable");
        expect((await lookupCertificate("0000-0000-0000-0000-0001")).kind).toBe("shown");
    });
});
