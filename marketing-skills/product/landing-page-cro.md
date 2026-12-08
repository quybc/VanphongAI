# Landing Page CRO Workflow

Use this workflow for a landing page, product page, pricing page, signup page, lead form, or other bounded conversion surface.

## Trigger conditions

- The user asks why a page does not convert or how to improve its conversion path.
- The user requests a section-by-section landing page audit.
- The user requests CTA, form, proof, offer, mobile, or experiment recommendations.
- The user asks for a conversion-focused rewrite grounded in the actual page.

## Primary output

Create `LANDING-CRO.md` when file output is requested or artifact mode is active. Otherwise return the same structure in the response.

## Input contract

Required:

- Page URL, page export, screenshot set, or complete page copy.
- Primary audience, traffic intent, and conversion event.
- Product, offer, market, and language.

Useful but optional:

- Traffic sources and message used before the visit.
- Device mix and major browser constraints.
- Baseline conversion rate with denominator, period, and event definition.
- Funnel steps after the page.
- Heatmaps, recordings, form analytics, experiments, and customer objections.
- Brand voice, legal requirements, and implementation constraints.

Do not block on absent analytics. Replace unsupported performance claims with instrumentation and test requirements.

## Dependencies

- Inspect the rendered page or supplied visual representation before diagnosing layout.
- Run retrieval before applying behavioral or persuasion claims.
- Use current official tools or documentation for performance, accessibility, and platform rules.
- Use `workflow-audit.md` when the decision spans the whole site or marketing system.

## Retrieval plan

Run two or three focused queries:

```text
python scripts/retrieve_marketing_context.py --query "landing page value proposition message match proof objections" --domain offer-messaging-copy --limit 5 --json
python scripts/retrieve_marketing_context.py --query "conversion friction form choice trust onboarding" --domain cro-funnels --limit 5 --json
python scripts/retrieve_marketing_context.py --query "controlled experiment conversion metric sample decision rule" --domain measurement-analytics --limit 5 --include-discovery --json
```

Adjust queries to the page type and audience. Verify discovery sources before using factual claims.

## Live checks

- Capture the final URL, observed date, page type, title, offer, price, CTA, and form behavior.
- Review the page at relevant viewport sizes when possible.
- Trace the primary CTA through the next step without submitting purchases or personal data.
- Check broken links, visible validation, policy links, and trust claims.
- Use current performance evidence when available. Do not infer speed from HTML alone.
- Verify any platform-specific checkout, tracking, or advertising requirement from official documentation.

## Analysis phases

### Phase 1: Define the conversion job

State who arrives, from where, with what intent, what they must understand, what action they should take, and what uncertainty blocks them. Separate the page goal from downstream business outcomes.

### Phase 2: Map the page

List sections in visual order. For each section record its purpose, customer question, evidence, CTA, and transition to the next section. Mark missing context instead of assuming it exists below an inaccessible fold.

### Phase 3: Test message match

Compare acquisition promise, hero message, offer, proof, and CTA. Evaluate clarity, specificity, differentiation, credibility, and continuity. Identify unsupported claims and hidden prerequisites.

### Phase 4: Inspect the decision sequence

Assess whether the page answers, in an appropriate order:

1. Is this for me?
2. What outcome or progress is offered?
3. Why should I believe it?
4. Why choose this alternative?
5. What does it cost or require?
6. What happens after I act?

Do not force this order when observed user intent supports another sequence.

### Phase 5: Inspect friction and trust

Review CTA hierarchy, navigation exits, forms, field necessity, error recovery, privacy explanation, payment or signup uncertainty, social proof quality, guarantees, contactability, and accessibility. Distinguish missing proof from weak presentation of existing proof.

### Phase 6: Review mobile and technical experience

Check content order, readability, tap targets, form inputs, sticky elements, overlays, layout shifts, media weight, and keyboard access using available evidence. Refer technical defects to implementation owners without inventing root causes.

### Phase 7: Create corrections

For each priority issue provide an exact change. Include revised copy or section logic where appropriate. Never add fabricated outcomes, urgency, testimonials, customer counts, or guarantees.

### Phase 8: Build the experiment backlog

For each test define hypothesis, target segment, changed element, primary metric, guardrail metric, instrumentation, minimum runtime logic, and decision rule. Do not supply a universal expected lift or sample size without actual baseline and variance data.

## LANDING-CRO.md contract

Use these headings in this order:

1. Executive conversion diagnosis
2. Scope, inputs, and limitations
3. Audience, traffic intent, and conversion job
4. Page and conversion-path map
5. Section-by-section findings
6. Message match and offer clarity
7. Proof, trust, and objection handling
8. CTA, form, and interaction friction
9. Mobile, accessibility, and performance observations
10. Prioritized corrections
11. Before and after copy or structure
12. Experiment backlog
13. Measurement requirements
14. Evidence notes and open questions

Each prioritized correction must include `Observation`, `Customer consequence`, `Change`, `Evidence`, `Confidence`, `Effort`, and `Metric`.

## Quality gates

- All layout findings come from an inspected rendering, screenshot, or explicit limitation.
- The analysis distinguishes traffic problems, offer problems, page problems, and downstream funnel problems.
- No benchmark or expected lift is presented as universal.
- Revenue scenarios use supplied traffic, conversion, value, and period with a visible formula.
- Rewrites preserve real capabilities, price, terms, and brand voice.
- Tests change a defined variable and have measurable decision rules.
- Current technical and policy claims are verified.
- The output contains no unresolved placeholders.

## Fallback

If the page cannot be loaded, request full-page screenshots, copy, form fields, CTA destination, and mobile captures. If only copy is available, limit conclusions to messaging and stated flow. If analytics are unavailable, define the events and baseline collection period needed before testing. If the offer is unclear, produce diagnostic questions before proposing a rewrite.

## Completion criteria

The workflow is complete only when the main conversion constraint is explicit, the top corrections are implementable, rewritten elements contain no invented proof, experiments are measurable, and the report clearly separates observations from hypotheses.
