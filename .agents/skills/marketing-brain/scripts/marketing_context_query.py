from __future__ import annotations

import re
from typing import Any


DOMAIN_RESEARCH_ALIASES = {
    "strategy-research": "strategy_market",
    "segmentation-positioning": "segmentation_positioning",
    "offer-messaging-copy": "offer_copy",
    "consumer-behavior": "consumer_behavior",
    "pricing-promotions": "pricing_promo",
    "brand-creative": "brand_creative",
    "content-editorial": "content_editorial",
    "organic-smm": "organic_smm",
    "creator-community": "creator_community",
    "paid-acquisition": "paid_acquisition",
    "lifecycle-crm": "lifecycle_crm",
    "cro-funnels": "cro_funnels",
    "seo-geo-ai-search": "seo_geo",
    "measurement-analytics": "measurement_attribution",
    "b2b-saas-gtm": "b2b_saas",
    "law-policy-ethics": "policy_ethics",
}
DOMAIN_LOOKUP = {
    alias: canonical
    for canonical, research_alias in DOMAIN_RESEARCH_ALIASES.items()
    for alias in {
        canonical,
        canonical.replace("-", "_"),
        research_alias,
        research_alias.replace("_", "-"),
    }
}
RU_MARKETING_LEXICON = (
    ("маркетинг", ("marketing",)),
    ("смм", ("smm", "social", "media")),
    ("соцсет", ("social", "media")),
    ("контент", ("content", "editorial")),
    ("телеграм", ("telegram", "channel")),
    ("видео", ("video", "creator")),
    ("рилс", ("reels", "short", "video")),
    ("ютуб", ("youtube", "video")),
    ("продвиж", ("growth", "promotion", "acquisition")),
    ("продвиг", ("growth", "promotion", "acquisition")),
    ("реклам", ("advertising", "ads", "paid")),
    ("таргет", ("targeting", "paid", "ads")),
    ("аудитор", ("audience", "segmentation")),
    ("позиционир", ("positioning",)),
    ("сегмент", ("segmentation",)),
    ("оффер", ("offer", "messaging")),
    ("предложен", ("offer", "value", "proposition")),
    ("копирайт", ("copywriting", "copy")),
    ("лендинг", ("landing", "page")),
    ("воронк", ("funnel", "conversion")),
    ("конверси", ("conversion", "cro")),
    ("удержан", ("retention", "lifecycle")),
    ("рассыл", ("email", "crm", "lifecycle")),
    ("покуп", ("purchase", "buyer")),
    ("поведен", ("behavior", "decision")),
    ("психолог", ("psychology", "behavior")),
    ("аналитик", ("analytics", "measurement")),
    ("атрибуц", ("attribution", "measurement")),
    ("эксперимент", ("experiment", "testing")),
    ("цен", ("pricing",)),
    ("скидк", ("promotion", "pricing")),
    ("бренд", ("brand", "creative")),
    ("креатив", ("creative", "advertising")),
    ("запуск", ("launch", "gtm")),
    ("стратег", ("strategy",)),
    ("исследован", ("research",)),
    ("конкурент", ("competitor", "research")),
    ("продаж", ("sales", "revenue")),
    ("саас", ("saas", "b2b")),
    ("б2б", ("b2b", "saas", "gtm")),
    ("сео", ("seo", "search")),
)
QUERY_TOKEN_PATTERN = re.compile(r"[^\W_]+", re.UNICODE)
QUERY_STOP_TERMS = {
    "about",
    "and",
    "for",
    "from",
    "how",
    "the",
    "with",
    "как",
    "для",
    "или",
    "это",
    "через",
    "сделать",
    "сделай",
    "нужно",
}
PLATFORM_ANCHOR_TERMS = {
    "facebook",
    "instagram",
    "linkedin",
    "reddit",
    "telegram",
    "tiktok",
    "youtube",
}


def resolve_domain(domain: str | None) -> dict[str, Any]:
    if domain is None or not domain.strip():
        return {
            "requested": domain,
            "canonical": None,
            "knowledge": None,
            "research_catalog": None,
            "recognized": True,
        }
    requested = domain.strip().casefold()
    canonical = DOMAIN_LOOKUP.get(requested)
    if canonical is None:
        normalized = requested.replace("_", "-")
        return {
            "requested": domain,
            "canonical": normalized,
            "knowledge": normalized,
            "research_catalog": requested.replace("-", "_"),
            "recognized": False,
        }
    return {
        "requested": domain,
        "canonical": canonical,
        "knowledge": canonical,
        "research_catalog": DOMAIN_RESEARCH_ALIASES[canonical],
        "recognized": True,
    }


def query_tokens(value: str) -> list[str]:
    return [
        token.casefold()
        for token in QUERY_TOKEN_PATTERN.findall(value)
        if len(token) > 1 and token.casefold() not in QUERY_STOP_TERMS
    ]


def contains_cyrillic(value: str) -> bool:
    return any("\u0400" <= character <= "\u04ff" for character in value)


def russian_query_expansion(query: str) -> dict[str, Any]:
    additions: list[str] = []
    seen = set(query_tokens(query))
    for token in query_tokens(query):
        for stem, english_terms in RU_MARKETING_LEXICON:
            if not token.startswith(stem):
                continue
            for term in english_terms:
                if term not in seen:
                    additions.append(term)
                    seen.add(term)
            break
    return {
        "contains_cyrillic": contains_cyrillic(query),
        "lexicon": "ru-en-marketing-v1",
        "added_terms": additions,
        "effective_query": " ".join([query, *additions]).strip(),
    }


def relevance_terms(query: str, additions: list[str]) -> list[str]:
    terms = query_tokens(query)
    if not additions:
        return terms
    latin_terms = [term for term in terms if not contains_cyrillic(term)]
    return list(dict.fromkeys([*latin_terms, *additions]))


def _term_matches(term: str, searchable_tokens: set[str]) -> bool:
    if term in searchable_tokens:
        return True
    if len(term) < 5:
        return False
    return any(
        token.startswith(term) or term.startswith(token)
        for token in searchable_tokens
        if len(token) >= 5
    )


def card_relevance(card: dict[str, Any], terms: list[str]) -> dict[str, Any]:
    searchable = " ".join(
        [
            str(card.get("claim", "")),
            str(card.get("application", "")),
            str(card.get("conditions", "")),
            str(card.get("conditions_json", "")),
            str(card.get("limitations", "")),
            str(card.get("limitations_json", "")),
            str(card.get("domains", "")),
            str(card.get("domains_json", "")),
            *[
                str(source.get("title", ""))
                for source in card.get("source_details", [])
                if isinstance(source, dict)
            ],
        ]
    )
    searchable_tokens = set(query_tokens(searchable))
    unique_terms = list(dict.fromkeys(terms))
    matched = [term for term in unique_terms if _term_matches(term, searchable_tokens)]
    anchors = [term for term in unique_terms if term in PLATFORM_ANCHOR_TERMS]
    missing_anchors = [term for term in anchors if term not in matched]
    coverage = len(matched) / len(unique_terms) if unique_terms else 0.0
    if not unique_terms:
        label = "unscored"
    elif len(matched) == len(unique_terms) == 1:
        label = "strong"
    elif len(matched) >= 2 and coverage >= 0.34:
        label = "strong"
    elif matched:
        label = "partial"
    else:
        label = "none"
    if missing_anchors and label == "strong":
        label = "partial"
    return {
        "label": label,
        "matched_terms": matched,
        "missing_anchor_terms": missing_anchors,
        "considered_terms": unique_terms,
        "term_coverage": round(coverage, 3),
    }


def summarize_verified_coverage(cards: list[dict[str, Any]]) -> dict[str, Any]:
    relevances = [card["retrieval"]["relevance"] for card in cards]
    strong_count = sum(item["label"] == "strong" for item in relevances)
    partial_count = sum(item["label"] == "partial" for item in relevances)
    best_coverage = max(
        (float(item["term_coverage"]) for item in relevances),
        default=0.0,
    )
    status = "none" if not cards else "adequate" if strong_count else "weak"
    return {
        "status": status,
        "result_count": len(cards),
        "strong_result_count": strong_count,
        "partial_result_count": partial_count,
        "best_term_coverage": round(best_coverage, 3),
        "policy": "Adequate requires at least one strong lexical match. Weak results remain visible and labeled.",
    }


def coverage_rank(coverage: dict[str, Any]) -> tuple[int, int, float, int]:
    status_rank = {"none": 0, "weak": 1, "adequate": 2}
    return (
        status_rank[str(coverage["status"])],
        int(coverage["strong_result_count"]),
        float(coverage["best_term_coverage"]),
        int(coverage["result_count"]),
    )
