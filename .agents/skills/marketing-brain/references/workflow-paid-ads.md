# Paid Advertising Workflow

Use this workflow to design, audit, or produce a paid acquisition system with verifiable claims, explicit economics, and testable decisions.

## Trigger conditions

- The user asks for paid ads, media strategy, campaign architecture, targeting, retargeting, or budget allocation.
- The user asks for search, social, display, video, marketplace, or app campaign copy, creative briefs, or diagnosis of CPA, CAC, ROAS, conversion, fatigue, or message match.
- The user asks for an experiment plan, launch plan, or optimization backlog for paid media.

Do not use this workflow for organic social content or a landing-only audit.

## Primary output

Create `AD-CAMPAIGNS.md` when file output is requested or artifact mode is active. Otherwise return the same contract in the response. The first line after the title must be `Workflow status: PASS`, `Workflow status: NEEDS_DATA`, or `Workflow status: BLOCKED`.

## Input contract

Required:

- Business objective, conversion event, offer, product facts, market, and language.
- Priority audience or customer state and the evidence supporting it.
- Candidate platforms, landing destinations, real creative capabilities, and budget constraint with currency and period.
- Legal, policy, brand, geography, timing, and operational constraints.

Required before launch-ready status:

- Tracking events, attribution window, consent behavior, and data owner.
- Baseline volume and economics with definitions, periods, and source systems.
- Approved claims, proof, terms, price, availability, destination QA, and account evidence sufficient to verify configuration.

Useful but optional:

- Historical spend, impressions, clicks, conversions, revenue, margin, retention, and cohort data.
- Creative-level results, search terms, placements, audiences, exclusions, change history, competitor research, interviews, sales notes, and landing experiments.
- Production lead times, localization needs, inventory limits, and sales capacity.

Ask only for missing inputs that change feasibility, economics, compliance, measurement, or launch safety.

## Dependencies

- Load `AUDIENCE-RESEARCH.md`, `COMPETITOR-REPORT.md`, `LANDING-CRO.md`, and brand guidance when present and relevant.
- Run retrieval before selecting persuasion, targeting, measurement, or experiment mechanics, and verify current platform capabilities, specifications, and policies from official documentation.
- Use account data for performance diagnosis and user-supplied economics for financial scenarios.
- Never infer a platform result, audience size, auction price, conversion rate, or revenue outcome.

## Retrieval plan

Run two or three focused queries adapted to the funnel and channel:

```text
python scripts/retrieve_marketing_context.py --query "paid acquisition audience intent creative offer message match" --domain paid-acquisition --limit 5 --json
python scripts/retrieve_marketing_context.py --query "advertising incrementality attribution control group experiment" --domain measurement-analytics --limit 5 --include-discovery --json
python scripts/retrieve_marketing_context.py --query "advertising claim disclosure privacy targeting policy" --domain law-policy-ethics --limit 5 --include-discovery --json
```

Use `offer-messaging-copy` for creative claims and `cro-funnels` for landing continuity. Open canonical discovery sources before relying on them.

## Live official checks

- Verify current campaign objectives, optimization events, placements, audience controls, exclusions, and account requirements in official platform documentation.
- Verify current ad formats, field limits, asset specifications, destination rules, review policies, and special-category or regulated-content rules for each selected placement.
- Verify conversion API, pixel, tag, consent mode, offline event, and attribution configuration against official implementation documentation.
- Verify current offer, price, terms, inventory, proof, landing claims, and conversion path on canonical product surfaces.
- Record the verification date and source for every changing requirement.

Do not reuse a static CPM, CPC, CPA, ROAS, audience-size, format, or platform-policy claim from a legacy source.

## Execution phases

### Phase 1: Normalize the paid media brief

Define the business decision, audience, customer state, offer, conversion event, market, time horizon, budget constraint, capacity, and risk. Separate facts, assumptions, and missing launch inputs.

### Phase 2: Validate offer and channel fit

Check whether paid traffic has a credible offer, proof, destination, operational capacity, and measurable next state. Choose platforms by intent, audience evidence, creative fit, policy eligibility, and measurement capability.

### Phase 3: Map the funnel and economics

Map impression, visit, lead, qualified opportunity, sale, retained customer, and margin where relevant. Show formulas and user inputs. Use scenarios rather than forecasts when a baseline is missing or unstable.

For break-even logic, state the exact value definition and period. Do not mix revenue ROAS with contribution-margin return or CAC with cost per lead.

### Phase 4: Establish measurement readiness

Define events, deduplication, consent, source of truth, attribution limits, offline outcomes, quality checks, and reporting latency. Identify what the platform can optimize and what the business actually values.

### Phase 5: Design campaign architecture

Define platform role, campaign objective, optimization event, audience or intent group, placement logic, exclusions, naming, budget control, learning boundaries, and destination. Avoid needless fragmentation.

### Phase 6: Build the audience and intent plan

Separate prospecting, high-intent demand capture, customer expansion, and remarketing only when lawful and useful. Define inclusion evidence, exclusion logic, overlap risk, suppression, and privacy constraints.

### Phase 7: Build the creative matrix

Cross audience state with problem, promised progress, mechanism, proof, objection, and format. For each concept write complete copy and an original visual or video brief. Remove unsupported authority, urgency, scarcity, comparison, and outcome claims.

### Phase 8: Verify message match

Compare ad promise, audience intent, landing headline, offer, proof, CTA, terms, and post-click event. Record every mismatch and the owner required to fix it before launch.

### Phase 9: Allocate budget by decision

Allocate budget to learn or scale a defined decision, not by a universal platform split. Preserve currency and period. Respect minimum operational volume only when current platform guidance or account data supports it.

### Phase 10: Design experiments

For each test define hypothesis, changed variable, assignment unit, primary metric, guardrails, minimum detectable effect or decision threshold, power or Bayesian method, maturity window, and stop rule.

Do not use a universal impression count, fixed runtime, or expected lift. Account for repeated looks, delayed outcomes, seasonality, and multiple comparisons where material.

### Phase 11: Create launch and optimization controls

Define preflight QA, approval, pacing, anomaly alerts, change log, review cadence, scale conditions, pause conditions, creative refresh triggers, and owner roles. Separate platform-reported results from incrementality evidence.

## AD-CAMPAIGNS.md contract

Use these headings in this order:

1. Executive paid media decision
2. Workflow status and blocking data
3. Scope, audience, offer, and assumptions
4. Verified platform and policy requirements
5. Funnel, economics, and scenario formulas
6. Measurement and attribution readiness
7. Platform roles and campaign architecture
8. Audience, intent, exclusion, and suppression plan
9. Creative matrix and complete ad variants
10. Landing message-match review
11. Budget allocation and pacing logic
12. Experiment backlog and decision rules
13. Launch checklist and optimization runbook
14. Evidence ledger, risks, and open questions

For every ad variant include `ID`, `Platform`, `Placement`, `Audience state`, `Campaign objective`, `Concept`, `Primary text`, `Headline`, `Description when supported`, `CTA`, `Destination`, `Visual or video brief`, `Proof source`, `Policy check`, `Primary metric`, `Guardrail`, and `Asset status`.

## Quality gate status

- `PASS`: current platform and policy facts are verified, claims and destinations are accurate, tracking and consent are ready, economics use valid inputs, full assets are complete, and launch controls have owners and decision rules.
- `NEEDS_DATA`: a safe strategy or draft is possible, but account data, budget, tracking, consent, baseline economics, proof, destination QA, creative capacity, or current platform verification is incomplete. List every gap and launch consequence.
- `BLOCKED`: the request requires illegal or prohibited advertising, discriminatory targeting, deceptive claims, fabricated proof, hidden terms, unsafe regulated claims, unauthorized data use, or another defect that cannot be repaired within scope.

Assign exactly one status. Creative completeness alone never qualifies a plan as `PASS`.

## Stop and fallback rules

- Stop launch-ready planning if the product, offer, audience, conversion event, or destination is unknown.
- Stop activation if tracking, consent, claim approval, or policy eligibility is unresolved.
- If budget is unknown, provide allocation logic and decision tiers without invented amounts.
- If baseline economics are absent, provide break-even formulas and required inputs without CPA, CAC, or ROAS predictions.
- If account access or official verification is absent, limit findings to supplied exports, mark affected assets `NEEDS_DATA`, and do not call them upload-ready.
- If landing message match fails, require the correction before recommending spend.

## Completion criteria

The workflow is complete only when platform roles are defensible, campaign structure supports a business decision, every claim and requirement is verified, economics are transparent, measurement and consent are ready or explicitly unresolved, creative and landing messages match, experiments have valid decision rules, the assigned status is justified, and an owner can launch or resolve each remaining gap without guessing.
