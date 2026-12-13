// Whether the energy certificate register is connected (FE-114, FE-115). It is not: the register adapter (ENERGY-53 to ENERGY-55,
// ENERGY-59) is a later task. Until it ships, the page shows only the sample certificates, says so for any other number, and holds back
// the approved lines that say the number goes to the register (the empty card's sentence, the strip's ENERGY-60 line and the
// "Sent only to the GOV.UK register" chip). The adapter's pull request turns this on, and the lines come back unchanged.
export const REGISTER_CONNECTED: boolean = false;
