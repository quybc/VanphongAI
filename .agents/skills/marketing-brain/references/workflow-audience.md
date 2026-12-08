# Audience and JTBD Research Workflow

Use this workflow for audience research, segmentation, ICP, JTBD, buyer behavior, objections, purchase criteria, interview planning, and message implications.

## Trigger conditions

Run this workflow when the user asks to:

- determine who is most likely to buy;
- segment a market by behavior or buying situation;
- define ICP, buyer groups, or customer jobs;
- explain adoption, switching, hesitation, or rejection;
- synthesize interviews, reviews, sales notes, or usage data;
- prepare research for positioning, product, pricing, content, or acquisition.

Do not run a full audience study when the user only asks for a mechanical rewrite for an already documented segment.

## Status model

- `PASS`: the conclusion is supported by sufficient evidence for the stated decision.
- `NEEDS_DATA`: the result is a useful hypothesis but requires named validation.
- `BLOCKED`: the requested confidence or decision cannot be supported responsibly.

Never replace evidence coverage with a persona score or a fabricated confidence percentage.

## Required inputs

- Product, service, or proposed offer.
- Market and geography.
- Decision the research must inform.
- Purchase or usage context.
- Price or expected price range.
- Current customer evidence, or an explicit statement that none exists.
- Known alternatives, including manual work and doing nothing.

## Optional inputs

- Interview transcripts and customer messages.
- Sales calls, win-loss notes, support tickets, and churn reasons.
- Reviews, search queries, community discussions, and survey responses.
- Behavioral analytics and cohort data.
- Existing `MARKETING-BRIEF.md`, `BRAND-VOICE.md`, or `COMPETITOR-REPORT.md`.
- Acquisition channels, deal cycle, retention, and unit economics.
- Regulated or excluded segments.

## Dependencies and precedence
Behavioral and first-party evidence outranks demographic convention. Recent evidence from the target market outranks broad practitioner claims. A segment must represent a meaningfully different situation, desired progress, decision process, or route to value.

Do not force a fixed number of segments. Do not invent names, ages, income, thoughts, emotions, diagnoses, cognitive biases, or physical reactions.

## Retrieval plan

Run one to three focused queries from the directory containing `SKILL.md`:

```text
python scripts/retrieve_marketing_context.py --query "customer jobs switching forces purchase situation alternatives" --domain consumer-behavior --limit 5 --json
python scripts/retrieve_marketing_context.py --query "market segmentation ICP prioritization and validation" --domain strategy-research --limit 5 --json
python scripts/retrieve_marketing_context.py --query "willingness to pay pricing research and decision criteria" --domain pricing-promotions --limit 5 --json
```

Select only queries relevant to the decision. Use practitioner material to form hypotheses, not to claim facts about the user's customers.

## Live checks
Use live research for current market definitions, product alternatives, pricing, policy constraints, and demographic or economic statistics. Prefer official company pages, regulators, primary research, and current datasets. Record geography, sample, period, method, source URL, and check date.

## Workflow phases

### Phase 1: Frame the decision

Define what will change after the research: target segment, product scope, positioning, price, channel, content, or experiment. Specify the confidence needed and the cost of a wrong decision.

### Phase 2: Build an evidence inventory

Classify every input as first-party behavior, first-party statement, public primary evidence, review or community evidence, practitioner material, or agent hypothesis. Record source, date, market, sample, and limitations.

### Phase 3: Extract observations

Code observable situations, triggers, attempted alternatives, desired progress, constraints, decision criteria, anxieties, habits, adoption barriers, proof needs, and outcomes. Preserve contradictory evidence and minority patterns when they affect the decision.

Do not translate a complaint directly into a universal customer truth.

### Phase 4: Form segment hypotheses

Group observations by meaningful differences in context and behavior. For every proposed segment state:

- qualifying situation;
- desired progress;
- current alternative;
- trigger;
- decision criteria;
- barriers and risks;
- route to reach the segment;
- supporting evidence;
- counterevidence;
- status.

Merge segments that would receive the same offer, proof, channel, and product experience.

### Phase 5: Build JTBD and switching forces

Write job stories in the form: `When [situation], I want to [motivation or action], so I can [desired progress]`.

Separate functional, emotional, and social dimensions only when evidence supports them. Describe push, pull, habit, and anxiety as hypotheses unless directly observed. Do not attach psychological labels to people.

### Phase 6: Prioritize for the stated decision

Use transparent criteria such as problem intensity, frequency, reachable demand, evidence quality, product fit, willingness-to-pay evidence, sales friction, and strategic fit. Show the evidence behind each criterion. Use ordinal labels, not fake precision.

### Phase 7: Derive implications

For each priority segment define suitable positioning, proof, offer, channel, onboarding, content themes, objections, and disqualifiers. Clearly separate observed customer language from suggested marketing language.

### Phase 8: Design validation

Create a research plan for unresolved assumptions. Include participant criteria, recruiting route, interview questions, sample logic, analysis method, disconfirming evidence, and the decision threshold. Do not promise that a small convenience sample represents the market.

## Exact output contract

When file output is requested or artifact mode is active, save the final artifact as `AUDIENCE-RESEARCH.md`. Otherwise return the same contract in the response. Use these sections in this order:

1. `Decision, scope, version, and overall status`
2. `Evidence inventory and coverage`
3. `Observed patterns and contradictions`
4. `Segment hypotheses`
5. `Priority segments and rationale`
6. `JTBD and switching forces`
7. `Decision criteria, barriers, and proof needs`
8. `Positioning, offer, channel, and product implications`
9. `Customer language and prohibited extrapolations`
10. `Unknowns and competing explanations`
11. `Interview and validation plan`
12. `Quality gate results`
13. `Next decision and owner`

Each segment must carry source references and one of the three statuses.

## Quality gates

- Decision fit: the study supports a named business or product decision.
- Evidence separation: observation, synthesis, judgment, and hypothesis are distinct.
- Behavioral segmentation: segments differ by situation or behavior, not decorative demographics.
- Evidence coverage: priority segments have multiple supporting observations or remain `NEEDS_DATA`.
- Counterevidence: contradictions and alternative explanations are preserved.
- JTBD integrity: job stories contain a situation, motivation, and desired progress.
- No fake psychology: no invented bias, emotion, diagnosis, or bodily response.
- No fake demand: market size, willingness to pay, and urgency are not inferred without evidence.
- Actionability: each priority segment changes at least one product or marketing decision.
- Validation: the plan can disconfirm the preferred hypothesis.

## Stop and fallback rules

- If no customer evidence exists, produce a provisional segment hypothesis map and validation plan with overall status `NEEDS_DATA`.
- If the user requires definitive audience conclusions without evidence, mark the request `BLOCKED` and explain the minimum evidence needed.
- If the market or product is undefined, ask up to three material questions before segmentation.
- If live statistics cannot be verified, omit them and continue with qualitative evidence.
- If personal data appears, redact identifiers and use only non-identifying patterns.
- If sources represent a biased sample, state the bias and restrict conclusions to that sample.

## Completion criteria
The workflow is complete when `AUDIENCE-RESEARCH.md` exists or the complete contract is returned in the response, every segment is traceable to evidence or labeled as a hypothesis, all gates have statuses, no invented persona details remain, and the document ends with a concrete next decision and validation owner.
