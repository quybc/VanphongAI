# Competitive Intelligence Workflow

Use this workflow to analyze alternatives, compare current market positions, identify strategic gaps, and create an evidence-grounded competitive plan.

## Trigger conditions

- The user asks for competitor research, market alternatives, positioning comparison, or differentiation.
- The user asks who competes for the same customer job or budget.
- The user requests a competitor report, battlecard foundation, or monitoring plan.
- A broader audit or strategy requires verified competitive context.

## Primary output

Create `COMPETITOR-REPORT.md` when file output is requested or artifact mode is active. Otherwise return the same contract in the response.

## Input contract

Required:

- Target business, product, URL, or product description.
- Priority market, geography, language, and audience.
- Customer job or buying situation under investigation.
- Decision the research must support.

Useful but optional:

- Known direct competitors and alternatives.
- Product, pricing, sales, win-loss, review, and customer interview data.
- Deal size, buying process, channel, and category constraints.
- Existing positioning, claims, and comparison pages.

Do not assume that the most visible search results are the most important commercial competitors.

## Dependencies

- Establish the target product and customer job before selecting competitors.
- Run retrieval for strategy, positioning, behavior, and measurement context.
- Verify market facts through current public primary sources.
- Use reviews and community discussions only as perception evidence.
- Observe robots, access controls, rate limits, and site terms.

## Retrieval plan

Run two or three queries tailored to the decision:

```text
python scripts/retrieve_marketing_context.py --query "competitive positioning category alternatives customer choice" --domain strategy-research --limit 5 --json
python scripts/retrieve_marketing_context.py --query "buyer switching barriers differentiation proof objections" --domain offer-messaging-copy --limit 5 --json
python scripts/retrieve_marketing_context.py --query "market research competitor monitoring evidence quality" --domain segmentation-positioning --limit 5 --include-discovery --json
```

If a requested domain is unavailable, use the closest taxonomy domain and review each returned result's scope. Open canonical sources before citing discovery leads.

## Live checks

- Verify that each named company and product currently exists.
- Use official home, product, pricing, documentation, security, legal, and changelog pages where relevant.
- Record observed date, geography, currency, billing period, taxes, and eligibility for prices.
- Distinguish public list price from negotiated or estimated price.
- Verify claimed features in product documentation or a directly observed interface.
- Date review samples and preserve the platform, sample bias, and uncertainty.

## Competitor model

Build the set across three types:

1. Direct competitors: similar solution for the same audience and job.
2. Indirect alternatives: different solution for the same progress.
3. Status quo: manual work, internal build, delay, or doing nothing.

Add an aspirational comparator only when it informs a specific capability, experience, or positioning decision. State why every comparator belongs in the set.

## Analysis phases

### Phase 1: Define the arena

Define the customer job, buying trigger, decision criteria, market boundary, and time horizon. Avoid category labels that hide meaningful alternatives.

### Phase 2: Establish the target baseline

Extract the target's audience, promise, offer, proof, pricing model, product capabilities, acquisition surfaces, and visible weaknesses. Label internal claims that lack external confirmation.

### Phase 3: Identify and qualify alternatives

Create a candidate list from user data, customer language, current search, review categories, marketplaces, and official integration ecosystems. Qualify candidates against the customer job and buying situation before deeper analysis.

### Phase 4: Build source packets

For each selected comparator capture canonical URLs, observed dates, product and offer facts, pricing context, audience signals, proof, current messaging, and limitations. Do not copy substantial source prose.

### Phase 5: Compare decision dimensions

Compare only dimensions material to customer choice, such as target segment, job coverage, time to value, implementation burden, integrations, trust, service model, pricing logic, proof, and switching cost. Mark unknowns as `Not verified`.

### Phase 6: Analyze positioning

Map category frame, audience, promised progress, differentiated mechanism, proof, objections addressed, and tone. Separate what the competitor says from what independent users report.

### Phase 7: Find strategic opportunities

Identify parity requirements, defensible differences, underserved jobs, message gaps, proof gaps, channel opportunities, and risks. Recommend copying no protected expression or deceptive tactic. Translate observations into original strategic choices.

### Phase 8: Create a response plan

Define what to preserve, improve, test, monitor, and explicitly avoid. Add owner roles, evidence needs, review cadence, and decision triggers.

## COMPETITOR-REPORT.md contract

Use these headings in this order:

1. Executive competitive decision
2. Scope, market boundary, and limitations
3. Target baseline
4. Competitor and alternative set
5. Source ledger and freshness
6. Customer decision criteria
7. Comparison matrix
8. Positioning and messaging map
9. Pricing and packaging observations
10. Customer perception signals
11. Strategic opportunities and threats
12. Recommended actions and experiments
13. Monitoring plan
14. Open questions

Every comparison row must include the dimension, target, competitors, source date, and confidence. Every recommendation must identify the underlying customer choice it is intended to influence.

## Quality gates

- Every competitor exists and is relevant to the defined customer job.
- Product, feature, price, policy, and company facts have current canonical sources.
- Unknown facts remain unknown rather than inferred from absence.
- Review evidence is not presented as representative without a valid sample.
- The report separates competitor claims, observed facts, customer perceptions, and analyst judgment.
- No market share, growth, traffic, spend, performance, or customer count is invented.
- Opportunities are specific, original, feasible, and connected to a buying decision.
- Dates, currencies, billing periods, geographies, and limitations are preserved.
- The output contains no unresolved placeholders.

## Fallback

If live research is unavailable, use user-provided competitor materials and clearly mark freshness as unverified. If no competitor set is known, create a candidate map and request confirmation before deep comparison. If prices or features are gated, mark them `Not publicly verified`. If the category is emerging, compare customer jobs and alternatives rather than forcing a conventional competitor grid.

## Completion criteria

The workflow is complete only when the comparison set is defensible, material facts are sourced and dated, uncertainties are visible, strategic opportunities follow from customer choice, and the user has a concrete monitoring and action plan.
