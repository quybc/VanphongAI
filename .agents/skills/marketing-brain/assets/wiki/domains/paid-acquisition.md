---
page_id: "page_domain_paid_acquisition"
title: "paid-acquisition"
page_type: "domain"
updated_at: "2026-07-22"
status: "verified"
card_refs:
  - "card_ad_effects_heterogeneous_by_firm"
  - "card_ad_roi_measurement_noise"
  - "card_google_ads_experiment_hygiene"
  - "card_incrementality_control_group"
  - "card_incrementality_precision_stratification"
  - "card_short_video_ad_spillover"
  - "card_telegram_ad_format"
  - "card_telegram_destination_quality"
  - "card_telegram_no_unsupported_absolutes"
source_refs:
  - "src_berman_feit_incrementality_2024"
  - "src_bytedance_ad_spillover_2025"
  - "src_dai_kim_luca_digital_ads_2023"
  - "src_google_ads_conversion_lift_2026"
  - "src_google_ads_experiment_practice_2026"
  - "src_lewis_rao_ad_returns_2015"
  - "src_telegram_ads_guidelines_2026"
---

# paid-acquisition

## A randomized field experiment across restaurants found digital advertising effects varied by firm characteristics, with larger gains for some independent, higher-rated, and higher-organic-traffic businesses.

Segment ad tests by preexisting firm attributes and organic demand, and avoid applying an average result uniformly across accounts.

Card: [card_ad_effects_heterogeneous_by_firm](../cards/card_ad_effects_heterogeneous_by_firm.md)
Evidence: B, confidence 0.84

- [Which Firms Gain from Digital Advertising? Evidence from a Field Experiment](https://pubsonline.informs.org/doi/abs/10.1287/mksc.2023.1436), locator: Abstract, DOI 10.1287/mksc.2023.1436

## Across 25 large field experiments, Lewis and Rao found advertising ROI estimates were often extremely imprecise and argued that randomized trials add unbiased information while observational methods face serious selection bias.

Plan ad incrementality tests around detectable effect size, variance, sample size, and cost. Treat observational attribution as vulnerable to targeting selection bias.

Card: [card_ad_roi_measurement_noise](../cards/card_ad_roi_measurement_noise.md)
Evidence: A, confidence 0.92

- [The Unfavorable Economics of Measuring the Returns to Advertising](https://academic.oup.com/qje/article-abstract/130/4/1941/1914592), locator: Abstract, DOI 10.1093/qje/qjv023

## Google Ads recommends a clear hypothesis, testing one variable at a time, selecting success metrics before the test, limiting base-campaign changes, and keeping experiment records.

Before launching an ad experiment, state one business-linked hypothesis, isolate the changed variable, choose one or two decision metrics, avoid contaminating the base, and log the result.

Card: [card_google_ads_experiment_hygiene](../cards/card_google_ads_experiment_hygiene.md)
Evidence: A, confidence 0.97

- [Test with confidence with the Experiments page](https://support.google.com/google-ads/answer/7281575?hl=en), locator: Sections 1 through 3: Set a clear hypothesis; Create your experiment; Analyze results

## Google defines Conversion Lift as a controlled experiment that separates audiences into treatment and control groups to estimate conversions caused by ad exposure.

Use a treatment and unexposed control design when the decision requires causal incremental conversions rather than attributed conversions alone.

Card: [card_incrementality_control_group](../cards/card_incrementality_control_group.md)
Evidence: A, confidence 0.98

- [About Conversion Lift](https://support.google.com/google-ads/answer/12003020?hl=en), locator: Sections: About Conversion Lift; How Conversion Lift works

## Berman and Feit report that latent stratification reduced average-treatment-effect variance by 30% to 60% in five catalog experiments under favorable identification conditions.

For noisy lift tests, consider preplanned heterogeneity models only when the strata model is identifiable, documented, and validated against a standard estimator.

Card: [card_incrementality_precision_stratification](../cards/card_incrementality_precision_stratification.md)
Evidence: B, confidence 0.83

- [Latent Stratification for Incrementality Experiments](https://pubsonline.informs.org/doi/abs/10.1287/mksc.2022.0297), locator: Abstract, DOI 10.1287/mksc.2022.0297

## A 2025 randomized ByteDance field experiment found substantial off-platform conversion spillover, which materially changed campaign cost-per-conversion estimates in the studied automobile campaign.

When evaluating short-form video ads, test off-platform outcomes where possible and do not assume platform-reported conversions capture the full effect.

Card: [card_short_video_ad_spillover](../cards/card_short_video_ad_spillover.md)
Evidence: B, confidence 0.82

- [Is the Money Spent on Short-Form Video Social Platforms Worth It?](https://pubsonline.informs.org/doi/10.1287/mksc.2023.0575), locator: Abstract, DOI 10.1287/mksc.2023.0575

## Telegram Ads currently limits ad text to 160 characters including spaces and prohibits line breaks, bullet points, and numbered lists in the ad text.

Draft Telegram Ads copy within the 160-character limit as a single clear text block with one destination.

Card: [card_telegram_ad_format](../cards/card_telegram_ad_format.md)
Evidence: A, confidence 0.99

- [Telegram Ad Policies and Guidelines](https://ads.telegram.org/guidelines), locator: Sections 1 and 2: Ad format; Editorial requirements

## Telegram requires ad destinations to be functional, active, relevant to the ad, and language-aligned; inaccessible, redirect-only, or mismatched destinations can be rejected.

Before moderation, verify that the landing page, bot, or channel is active, complete, directly relevant, and matches the ad language.

Card: [card_telegram_destination_quality](../cards/card_telegram_destination_quality.md)
Evidence: A, confidence 0.99

- [Telegram Ad Policies and Guidelines](https://ads.telegram.org/guidelines), locator: Sections 4.1 through 4.4: Destination requirements

## Telegram prohibits deceptive claims, clickbait, exaggerated comparisons, and unsupported absolute or superlative claims in ads.

Replace absolute superiority and guaranteed-outcome wording with specific, supportable claims and clear product context.

Card: [card_telegram_no_unsupported_absolutes](../cards/card_telegram_no_unsupported_absolutes.md)
Evidence: A, confidence 0.99

- [Telegram Ad Policies and Guidelines](https://ads.telegram.org/guidelines), locator: Section 5.4: Deceptive, misleading, or predatory advertising
