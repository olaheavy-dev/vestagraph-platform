# Review checklist

Use the checks that apply to the page. Spend time on findings that change user comprehension, task completion, trust or maintainability. Treat visual conventions as prompts for judgement.

| Check | What to look for |
| --- | --- |
| Task and hand-off | Can someone tell where they are, what they can do and what will happen next? Follow the main path through its actual destination and try to recover. Flag advertised, unfinished or subtly different features. |
| Visual hierarchy | In the first screen, identify the strongest action and what competes with it. Recheck small screens and longer content. Give supporting actions less weight while keeping them discoverable. |
| Distinctiveness | Use the subject and the product's design system to decide what the page should look like. Test whether artwork, imagery, icons, dividers, tags and motion inform or orient. Keep one strong visual idea where the page needs one. Retain familiar controls and meaningful labels. |
| Copy and data | Check labels, scope, language, source and freshness. Use the same sample and real data rules in both views. Distinguish missing data from a negative result. Record any new wording for review where the project requires it. |
| Accessibility and interaction | Check keyboard order and visible focus, meaningful names, text alternatives, touch targets, text reflow, themes and reduced motion. Measure relevant contrast against the actual surface. Record which checks were automated or manual. Check whether a visual cue still works when colour, motion or hover is absent. |
| States and loading | Cover idle, in-progress, success, error and relevant partial, unavailable or empty states. Keep user input on recovery where appropriate. Verify image dimensions and layout stability, and use the actual build for performance conclusions. |
| Shared system | Reuse established type, spacing, colours, controls, evidence and state patterns. Note downstream effects of changing a shared component or a route contract. Confirm any deviation with the user if it changes an accepted decision. |
| Preview quality | Identify the source baseline and proposal revision. Verify every pair with the [visual delivery checks](#visual-delivery-checks) before sharing. |
| End-to-end finish | Show the whole proposed page and its neighbouring hand-off as context. Prove the final implementation with the task path and fresh captures. Mark unbuilt routes, unsupported states and untested devices precisely. |

For each material finding, write where it occurs, what the visitor experiences, what you recommend, and how you would verify the result. When revising a previous proposal, name the visible differences so the user knows what they are approving.

## Artwork and placement

- Identify the artwork that defines the product's character. Keep its identity in view when proposing changes of size, crop or placement. Explain any proposed removal or substitution.
- Decide what each visual adds before drawing the layout. An illustration can explain a step or a relationship. Photography can show a place, a texture or a feeling. Use existing project artwork where it already fits, and propose new work where an image would make a missing idea visible.
- Place each image next to the step or idea it illustrates. Test the reading order when the layout stacks and keep a distinct role for each image if two share a section. Use the final crops to verify that the main subject remains visible. For Vestagraph, let the street establish the neighbourhood as a full-width scene and place the park by the explanation of what a postcode check can show.

## Visual delivery checks

- **Coverage.** For a page with both themes, deliver six matched pairs across mobile, tablet and desktop. Review the full page in each combination, including the lower sections and footer. Add short captures of complete sections where the full-height image would be hard to inspect. Mark a theme as unavailable when the product has no baseline for it.
- **Parity.** Match the route, sample data, state, viewport width, theme and section boundaries within each pair. If an item moves across a boundary, capture enough of both views to show it. Use the same capture settings and include complete controls, lists and captions.
- **Inspection.** Open the exact before and after files you plan to share, in the intended viewer and at readable zoom. Check headings, line wrapping, icons, image edges, list rows, tables, the bottom of each section and contrast in both themes. Inspect dense sections row by row. Where browser markup is available, check local bounds for changes that can squeeze or overlap content. An automated accessibility scan or a page-wide overflow check cannot replace this inspection.
- **Presentation.** Use a labelled table or equivalent view that identifies width, theme and before or after. Give direct links to the full page and readable section views. Verify that each link opens the right visual. Correct clipping, overlap and malformed exports and inspect the new files before requesting approval. Disclose missing or unverified views and mark the review incomplete when required evidence is unavailable.

## Distinctiveness pass

Run this pass on the current page, the proposal and the implementation. Inspect the whole page and try its main action. Treat the following as signals to investigate. A visual choice earns its place when it serves the content, the audience or the established identity.

| Signal | Review test |
| --- | --- |
| An interchangeable first screen | Cover the logo. Can you still tell what this product helps someone do? Use the actual task, a relevant illustration or a real sample to make the purpose visible. |
| Hype, invented trust signals or generic labels | Look for claims that could sit on any website, unsourced numbers and testimonials, and buttons whose labels conceal their destination. Write in concrete terms using the project's approved wording and evidence. |
| The same card repeated for different jobs | Check whether the content is a comparison, a sequence, a list, or a decision before picking a layout. A source list and a set of actions need different treatment. |
| Decoration competing with the task | Inspect gradients, glows, pills, dividers, oversized icon tiles and motion. Keep them where they help people recognise the brand, scan information or understand a state change. Use a number where it conveys order or links a fact to an explanation. |
| Polish concentrated above the fold | Read the lower copy and use the mobile menu, form and link destinations. Check what happens after an empty submission or an unfinished destination. A polished hero cannot resolve a broken task. |

For Vestagraph, the illustrated postcode sample passes the first test because it shows the product's subject and output. The repeated source cards fail the layout test when they all go to the same destination. The numbered school notes earn their place because each links an explanation to a specific detail.

**Source inspiration.** The distinctiveness and finish checks draw on *Unvibe*, and the staged visual review draws on *Flyer Carousel*, in *Two prompts I design with* by Koladele Olaitan (@publikphigor), 10 December 2026. The workflow and checks above are written for product review. Brand-specific preferences from the guide, promotional advice, export steps and optional services are outside this workflow.
