# 0071: The Privacy notice's contact address, and how request emails are handled

**ID:** SE-15 (with SE-11, SE-13, FE-99, IN-12)  
**Status:** Accepted (founder, 20 Dec 2026, prompt windows)  
**Date:** 2026-12-20  
**Stage:** 5b (the first public web deploy, IN-12)  
**Amends (no older text is rewritten):** [0065](0065-controller-name-in-the-privacy-notice.md), its **Contact** line only (the address was privacy@vestagraph.co.uk); [0069](0069-legitimate-interest-assessments-first-notice.md), whose "Privacy requests" section names the same address. The controller's name and everything else in 0065 and 0069 stand.

## Context
The web app is about to be deployed publicly for the first time, with the area check still closed (IN-12). The release's launch guard (`tools/launch_guard.py`, OP-06) blocks any page that shows "To be written before launch (SE-02)". The Privacy notice showed it twice: in the line under its heading and in the placeholder box in "Contact", where the mail service that receives privacy requests, and how long those emails are kept, were still unwritten (SE-13).

The address the notice gave, privacy@vestagraph.co.uk, receives no mail: the `vestagraph.co.uk` zone has no mail records. The address hello@vestagraph.com works. Cloudflare Email Routing forwards it to a Gmail inbox, and replies are sent through Resend (both set up on 20 Dec 2026). A notice that gives an address nobody reads would fail UK GDPR Article 13(1)(a) in practice, because people could not reach the controller.

## Options
1. **"Point it at hello@"** (chosen): the notice, and every text that repeats its contact, gives hello@vestagraph.com. Cost: none. It works today.
2. **Set up mail for privacy@vestagraph.co.uk first**: needs mail records on the `.co.uk` zone and another forwarding rule, and holds the deploy until then.
3. **Keep privacy@ and say it is not yet live**: the notice would give a contact that fails.

For the mail-service sentence:
1. **"As drafted"** (chosen): the sentence names the services and the keeping period, without transfer details.
2. **"Add transfer details (Recommended)"**: also says where Google and Resend process the email and under which safeguard. More complete, but needs facts about each provider's transfers that no record holds yet.

For the keeping period: **"12 months (Recommended)"**.

## Decision
The founder's answers, 20 Dec 2026, in prompt windows:
- **Contact:** "Point it at hello@". The Privacy notice, and anything that repeats its contact (the chat's consent card, WCHAT-112), uses **hello@vestagraph.com** instead of privacy@vestagraph.co.uk.
- **The mail-service sentence:** "As drafted" (over "Add transfer details (Recommended)"). It replaces the placeholder box in "Contact", word for word: "Email to hello@vestagraph.com reaches us through Cloudflare Email Routing, which forwards it to our Gmail inbox (Google). Our replies are sent through Resend. We keep a privacy request email and our reply for 12 months after we answer, then delete them."
- **Keeping period:** "12 months (Recommended)": a privacy request email and our reply are kept for 12 months after we answer, then deleted.
- **Lawful basis for keeping them:** "Add one sentence (Recommended)", after the pre-push review noted that "legal obligation" covers answering a request, not keeping it afterwards. The Contact card adds: "We keep them on legitimate interests, to show how we handled a request."
- **How it works, step 3:** "Hide the step first" (over "Leave it for now (Recommended)"), because printing is not built. Recorded in FE-99.
- **The deploy:** "Public, check closed (Recommended)". Recorded in IN-12.

With the sentence written, the notice has no placeholder, so the line under its heading ("This notice is not finished…") goes too (PRIV-01, PRIV-03, PRIV-24).


## Assessment: keeping a privacy request after it is answered
In the shape of 0069's assessments (0063 point 9: a written assessment for each use on legitimate interests).

**Personal data:** the sender's email address, any name or details they write, and our reply.
- **Purpose:** to show how a request was handled if the person or the ICO later asks.
- **Necessity:** the email and the reply are the record of what was asked and answered; no other copy is made, and nothing else is kept with them.
- **Balance:** the person chose to write; the record is used for nothing else, is not shared beyond the mail services named in the notice, and the right to object applies.
- **Keeping:** 12 months after we answer, then deleted ("12 months (Recommended)"). Copies held by the mail services themselves (for example a sending service's own logs) follow those services' terms, which were not checked for this record.
- **Outcome:** legitimate interests apply. Answering the request stays on legal obligation (0069, "Privacy requests").

## Consequences
- **privacy@vestagraph.co.uk can come back later**, once mail records exist on the `.co.uk` zone. Moving the contact back would be a new decision, and the notice, the consent card and PRIV-04, PRIV-14 and PRIV-24 change with it.
- **Google handles mail on a consumer Gmail account, under its own terms.** There is no data processing agreement with Google for it. Resend sends the replies under its terms.
- **Transfer details for Google and Resend were not added** ("As drafted"). Revisit before the chat or sign-in launches, when more personal data arrives, and when a mail-service change is made (0063, 0069 "Revisit when").
- **Older texts keep privacy@vestagraph.co.uk** where they record what was true when written: 0065, 0069, the plans, designs and reviews under `docs/superpowers/` and `docs/reviews/`, and a fixture string in `tools/tests/test_tools_launch_guard.py`. Nothing in them is rewritten.
- **The Privacy notice names the 12 months** (PRIV-25's period list gains "12 months", already allowed by the notice's period check because Recent postcodes use it, SE-08).
