# Social media content plan (for when the product is public)

**Status:** Idea, not scheduled (founder, 7 Dec 2026). Nothing here is built or decided. It becomes work only when the first public product is near (decision [0046](../decisions/0046-public-area-check-first.md): a free public area check comes first; the prototype itself is never a public demo, [0045](../decisions/0045-prototype-is-a-private-reference.md)). Listed as an idea in [doc 05](../product/05-ideas-and-product-thinking.md).

**Where it came from (founder, 7 Dec 2026, typed):**
- "For when the product is ready, just asking what can of content can you create for our social media like TikTok, instagram and twitter that can attract people to the website and would be quality contents" [sic], pointing to a driving-lesson app's Instagram reel (a 3D drive down a real, named street with a location tag, big captions and an A/B "What would you do?" question with a countdown).
- "I don't want just quiz I want a sell of what our website does turned into content animation driving through the website".
- "So we need to thinks of loads of contents around this" [sic], then "Yes save it".

## The idea

Short vertical videos (9:16) in which the camera "drives" through Vestagraph's own screens, one after another, with a location tag, big bold captions and smooth moves, the way the reel drives down a street. Each video sells one thing the website does. Quizzes are an occasional extra, not the main format.

## The hero video: "Drive through Vestagraph" (30–45 s)

```mermaid
flowchart LR
    A["1 · Pin tag drops on the map<br/><i>Found a flat you like?</i>"] --> B["2 · Postcode typed in<br/><i>Check the area in seconds.</i>"]
    B --> C["3 · At a glance, topics pop in<br/><i>Everything the listing doesn't tell you.</i>"]
    C --> D["4 · Zoom into one topic and its source<br/><i>And where every fact comes from.</i>"]
    D --> E["5 · Costs build up to the total<br/><i>See what it really costs.</i>"]
    E --> F["6 · Two homes slide in side by side<br/><i>Compare before you decide.</i>"]
    F --> G["7 · A question is ticked off<br/><i>Track every question until you're sure.</i>"]
    G --> H["8 · End card: logo and web address<br/><i>Buying or renting in England? Start with Vestagraph.</i>"]
```

Each scene also stands alone as a 10–15 s feature clip, so one recording session feeds many posts. Screens that are not public yet (for example Compare or the question tracker) are left out until they are.

## The series (about 60 ideas)

Each series keeps the same look every time, so viewers recognise it.

### 1. "Drive through Vestagraph": product tours (the main series)
1. The full tour above
2. "Check an area in 10 seconds"
3. "The real cost of a home, built up line by line"
4. "Compare two homes side by side"
5. "Your questions, tracked until you decide"
6. "Where every fact comes from" (source labels and About the data)
7. "Things to check in person, before the viewing"
8. "Renting? Here's your version"
9. "Buying? Here's yours"
10. "Your recent postcodes, kept only on your device" (privacy built in)

### 2. "Before you book the viewing": one area topic per episode
The camera drives into one topic panel: the fact, its source and what to ask.
11. Flood risk · 12. Recorded crime · 13. Schools and inspections · 14. Broadband · 15. Transport and bus stops · 16. Radon · 17. Air quality · 18. Green space · 19. Planning applications nearby · 20. Council tax band · 21. Sold prices nearby · 22. Local rents · 23. Deprivation ranking · 24. Affordability

### 3. "The costs nobody mentions": money explainers
Each one animated from the cost engine's output.
25. Stamp duty in 30 seconds · 26. First-time buyer relief · 27. Service charge · 28. Ground rent · 29. Leasehold and freehold · 30. "Your rent is really…" (bills and council tax) · 31. Deposit and fees · 32. How the monthly mortgage figure moves · 33. "Same price, two homes, different real cost"

### 4. "Rent or buy?": decision stories
34. "Keep renting or buy?", walked through in the product · 35. "Two flats, one street: which costs more?" · 36. "First home, start to finish" · 37. "Moving to a new city: check an area you've never visited"

### 5. "Ask before you sign": checklists
Carousels and short videos from the product's check-in-person and question lists.
38. Ten questions at a viewing · 39. Questions for the letting agent · 40. Questions about a lease · 41. Signs of damp to look for · 42. What to check in the first week of a tenancy

### 6. "Myth or fact?": quick hooks (the quiz format, used now and then)
43. "Flood risk is only for houses near rivers" · 44. "Council tax is the same everywhere" · 45. "A long lease means no problems" · 46. "A low price means a good deal". Each answer comes from a cited source, never a verdict on a home.

### 7. Behind the build: trust and story
47. "Why we never call a home 'safe'" · 48. "Where our data comes from" (official open data) · 49. "We don't store your postcodes: here's how" · 50. "Building Vestagraph, week by week" (the founder's story) · 51. "A feature you asked for" (for example Report a problem)

### 8. Seasonal and timely
52. Stamp duty changes, when GOV.UK announces them · 53. Student house-hunting season · 54. New year, new home · 55. Spring buying season · 56. Rent rises: what to check first

### 9. Remixes of the same footage
57. Tour clips stitched into "a day in the life of a house hunter" · 58. Split screen: "the listing" and "what Vestagraph shows" · 59. "Reply to a comment" videos that check the area a viewer names (the area only, never a person's home) · 60. A carousel version of each video for Instagram and X

## Rules every post follows

These are the project's own rules (`AGENTS.md`), applied to marketing:
- **Real figures only, each with its source** (rules 1 and 3). Figures on screen come from the cost engine and the data files (rule 2), never typed into the video by hand. Until live data is in, use the sample postcodes and label them as examples.
- **No "safe", "verified", "approved" or "good area" claims** (rule 4). A reveal shows the fact and where it comes from, not a judgement.
- **Areas only, never people's homes or real listings:** a postcode or street name is fine; a recognisable private house, a real listing's photos or its text is not (decision [0028](../decisions/0028-no-scraping.md)).
- **Advertising rules:** paid posts and creator posts follow the UK advertising code (the CAP Code), for example a paid creator post is labelled as an ad.
- **Every picture or clip** used is recorded in the [asset register](../assets/README.md) before it is committed.

## How the videos could be made (to decide when the time comes)

| Option | What it means | Cost and licence | Effort |
|---|---|---|---|
| **A. Remotion (agent's recommendation)** | Videos written as code (React). It animates real recordings of the app (camera moves, zooms, pin tags, captions), so a new episode means changing the topic and captions, not starting again | Free for individuals and companies of up to 3 people, commercial use included; a paid company licence above that. Source-available, not open source ([remotion.dev/license](https://www.remotion.dev/license), read 7 Dec 2026). A new package, so the founder approves it; it would live in its own folder or repository, not in the website | Medium once, then cheap per video |
| B. Screen recordings and a free editor | Playwright records the app; a free editor (for example DaVinci Resolve) adds captions and zooms by hand | Free | Low to start, slow to update |
| C. A motion designer | They work from this storyboard and our recordings | Paid per video | Low for us, highest cost |

A 3D street view like the reel's would need 3D map data whose licence allows marketing use: a separate cost and licence decision, not needed to start.

## Suggested rhythm (to revisit)

Two or three posts a week: series 1 to 3 in turn, with series 4 to 9 filling the gaps. One set of app recordings feeds every series.
