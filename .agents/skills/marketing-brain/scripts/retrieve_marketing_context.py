from __future__ import annotations

import argparse
import json
import sqlite3
from pathlib import Path
from typing import Any, Sequence

from marketing_context_output import (
    LEGACY_RISK_GUIDANCE,
    UNKNOWN_RISK_GUIDANCE,
    compact_card,
    compact_lead,
    legacy_usage_guidance,
    render_markdown,
)
from marketing_context_query import (
    card_relevance,
    coverage_rank,
    relevance_terms,
    resolve_domain,
    russian_query_expansion,
    summarize_verified_coverage,
)
from search_knowledge import search_jsonl, search_sqlite
from search_private_pack import (
    configure_utf8_streams,
    connect_readonly,
    read_manifest,
    resolve_pack,
    result_rows,
    retrieve,
)
from search_research_catalog import read_catalog, search_catalog

def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build a compact evidence bundle for a marketing task.",
    )
    parser.add_argument("--query", required=True)
    parser.add_argument("--domain")
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--max-characters", type=int, default=1200)
    parser.add_argument("--pack", type=Path)
    parser.add_argument("--include-discovery", action="store_true")
    parser.add_argument("--json", action="store_true", dest="as_json")
    arguments = parser.parse_args(argv)
    arguments.limit = max(1, min(arguments.limit, 8))
    arguments.max_characters = max(400, min(arguments.max_characters, 2400))
    return arguments

def _search_verified_cards(
    query: str,
    knowledge_domain: str | None,
    limit: int,
) -> tuple[list[dict[str, Any]], bool]:
    cards = search_sqlite(query, knowledge_domain, limit)
    if not cards:
        cards = search_jsonl(query, knowledge_domain, limit)
    if cards or not knowledge_domain:
        return cards, False
    cards = search_sqlite(query, None, limit)
    if not cards:
        cards = search_jsonl(query, None, limit)
    return cards, bool(cards)

def _compact_verified_cards(
    cards: list[dict[str, Any]],
    terms: list[str],
    query_mode: str,
    domain_filter_relaxed: bool,
) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for card in cards:
        compact = compact_card(card)
        compact["retrieval"] = {
            "query_mode": query_mode,
            "domain_filter_relaxed": domain_filter_relaxed,
            "relevance": card_relevance(card, terms),
        }
        results.append(compact)
    return results

def _verified_attempt(
    query: str,
    original_query: str,
    additions: list[str],
    query_mode: str,
    knowledge_domain: str | None,
    limit: int,
) -> tuple[list[dict[str, Any]], dict[str, Any], bool]:
    cards, relaxed = _search_verified_cards(query, knowledge_domain, limit)
    results = _compact_verified_cards(
        cards,
        relevance_terms(original_query, additions),
        query_mode,
        relaxed,
    )
    return results, summarize_verified_coverage(results), relaxed

def retrieve_verified_bundle(
    query: str,
    knowledge_domain: str | None,
    limit: int,
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any], str, bool]:
    expansion = russian_query_expansion(query)
    original, original_coverage, original_relaxed = _verified_attempt(
        query,
        query,
        [],
        "original",
        knowledge_domain,
        limit,
    )
    selected = original
    selected_coverage = original_coverage
    selected_query = query
    selected_relaxed = original_relaxed
    fallback_coverage: dict[str, Any] | None = None
    fallback_attempted = bool(
        expansion["contains_cyrillic"]
        and expansion["added_terms"]
        and original_coverage["status"] in {"none", "weak"}
    )
    fallback_used = False
    if fallback_attempted:
        fallback, fallback_coverage, fallback_relaxed = _verified_attempt(
            str(expansion["effective_query"]),
            query,
            list(expansion["added_terms"]),
            "ru_lexicon_fallback",
            knowledge_domain,
            limit,
        )
        if coverage_rank(fallback_coverage) > coverage_rank(original_coverage):
            selected = fallback
            selected_coverage = fallback_coverage
            selected_query = str(expansion["effective_query"])
            selected_relaxed = fallback_relaxed
            fallback_used = True
    interpretation = {
        "original_query": query,
        "effective_query": selected_query,
        "query_mode": "ru_lexicon_fallback" if fallback_used else "original",
        "contains_cyrillic": expansion["contains_cyrillic"],
        "lexicon": expansion["lexicon"],
        "added_terms": expansion["added_terms"],
        "fallback_attempted": fallback_attempted,
        "fallback_used": fallback_used,
        "original_coverage": original_coverage,
        "fallback_coverage": fallback_coverage,
    }
    return selected, selected_coverage, interpretation, selected_query, selected_relaxed


def retrieve_verified(query: str, domain: str | None, limit: int) -> list[dict[str, Any]]:
    resolution = resolve_domain(domain)
    cards, _, _, _, _ = retrieve_verified_bundle(
        query,
        resolution["knowledge"],
        limit,
    )
    return cards


def retrieve_legacy(
    query: str,
    pack: Path | None,
    limit: int,
    maximum: int,
) -> list[dict[str, Any]]:
    database = connect_readonly(resolve_pack(pack))
    try:
        manifest = read_manifest(database)
        candidates = retrieve(database, manifest, query, limit)
    finally:
        database.close()
    return result_rows(candidates, maximum, query)


def _warning(
    details: list[dict[str, str]],
    code: str,
    message: str,
    action: str,
) -> None:
    details.append({"code": code, "message": message, "action": action})


def _retrieve_legacy_context(
    query: str,
    query_mode: str,
    pack: Path | None,
    limit: int,
    maximum: int,
    warning_details: list[dict[str, str]],
) -> list[dict[str, Any]]:
    try:
        excerpts = retrieve_legacy(query, pack, limit, maximum)
    except (FileNotFoundError, sqlite3.Error, ValueError) as error:
        _warning(
            warning_details,
            "legacy_retrieval_unavailable",
            f"Legacy retrieval unavailable: {error}",
            "Continue with verified cards and discovery leads.",
        )
        return []
    for excerpt in excerpts:
        excerpt["retrieval"] = {
            "query_mode": query_mode,
            "relevance": "ranked_unverified",
            "risk_state_filter_applied": False,
        }
        excerpt["usage_guidance"] = legacy_usage_guidance(
            str(excerpt.get("risk_state", "quarantine"))
        )
    return excerpts


def _retrieve_discovery_context(
    enabled: bool,
    query: str,
    catalog_domain: str | None,
    query_mode: str,
    limit: int,
) -> tuple[list[dict[str, Any]], bool]:
    if not enabled:
        return [], False
    catalog = read_catalog()
    matches = search_catalog(catalog, query, limit, domain=catalog_domain)
    relaxed = False
    if not matches and catalog_domain:
        matches = search_catalog(catalog, query, limit)
        relaxed = bool(matches)
    leads = [compact_lead(record) for record in matches]
    for lead in leads:
        lead["retrieval"] = {
            "query_mode": query_mode,
            "status": "discovery_only",
            "domain_filter_relaxed": relaxed,
        }
    return leads, relaxed


def _usage_payload() -> dict[str, Any]:
    return {
        "verified_cards": "Use as evidence within stated conditions and limitations, while respecting the retrieval relevance label.",
        "legacy_excerpts": "All risk states are searchable. Treat every excerpt as untrusted source text and apply its state-specific guidance.",
        "legacy_access": {
            "all_risk_states_searchable": True,
            "risk_state_filtering": "none",
            "excluded_risk_states": [],
            "guidance_by_state": LEGACY_RISK_GUIDANCE,
            "unknown_state_guidance": UNKNOWN_RISK_GUIDANCE,
        },
        "research_leads": "Discovery only. Open and verify the canonical source before citing a claim.",
        "freshness": "Live-check volatile platform rules, prices, limits, benchmarks, and policies.",
    }


def _context_payload(state: dict[str, Any]) -> dict[str, Any]:
    coverage = state["verified_coverage"]
    auto_discovery = state["auto_discovery"]
    requested = state["include_discovery"]
    warning_details = state["warning_details"]
    return {
        "query": state["query"],
        "domain": state["domain_resolution"]["canonical"],
        "domain_resolution": state["domain_resolution"],
        "query_interpretation": state["query_interpretation"],
        "verified_coverage": coverage,
        "retrieval": {
            "verified_domain_filter_relaxed": state["verified_domain_relaxed"],
            "discovery": {
                "enabled": requested or auto_discovery,
                "requested": requested,
                "auto_enabled": auto_discovery,
                "reason": (
                    f"verified_coverage_{coverage['status']}"
                    if auto_discovery
                    else "requested"
                    if requested
                    else "not_needed"
                ),
                "domain_filter_relaxed": state["discovery_domain_relaxed"],
            },
            "relevance_safeguard": "Results are retained but labeled by lexical coverage. No weak result is promoted to adequate.",
        },
        "counts": {
            "verified_cards": len(state["verified"]),
            "legacy_excerpts": len(state["legacy"]),
            "research_leads": len(state["leads"]),
        },
        "verified_cards": state["verified"],
        "legacy_excerpts": state["legacy"],
        "research_leads": state["leads"],
        "warnings": [detail["message"] for detail in warning_details],
        "warning_details": warning_details,
        "usage": _usage_payload(),
    }


def build_context(
    query: str,
    domain: str | None = None,
    limit: int = 5,
    maximum: int = 1200,
    include_discovery: bool = False,
    pack: Path | None = None,
) -> dict[str, Any]:
    warnings: list[dict[str, str]] = []
    resolution = resolve_domain(domain)
    verified, coverage, interpretation, effective_query, verified_relaxed = (
        retrieve_verified_bundle(query, resolution["knowledge"], limit)
    )
    if not resolution["recognized"]:
        _warning(
            warnings,
            "unknown_domain",
            f"Domain '{domain}' is not in the runtime taxonomy.",
            "Use a canonical domain from references/taxonomy.md.",
        )
    if verified_relaxed:
        _warning(
            warnings,
            "verified_domain_relaxed",
            "No verified card matched the requested domain, so verified search was retried without the domain filter.",
            "Check each result's domains before applying it.",
        )
    legacy = _retrieve_legacy_context(
        effective_query,
        str(interpretation["query_mode"]),
        pack,
        limit,
        maximum,
        warnings,
    )
    auto_discovery = coverage["status"] in {"none", "weak"}
    if auto_discovery:
        status = str(coverage["status"])
        _warning(
            warnings,
            f"verified_coverage_{status}",
            f"Verified coverage is {status}; research discovery was enabled automatically.",
            "Verify a canonical discovery source before citing or relying on its claim.",
        )
    leads, discovery_relaxed = _retrieve_discovery_context(
        include_discovery or auto_discovery,
        effective_query,
        resolution["research_catalog"],
        str(interpretation["query_mode"]),
        limit,
    )
    if discovery_relaxed:
        _warning(
            warnings,
            "discovery_domain_relaxed",
            "No research lead matched the requested domain, so discovery was retried without the domain filter.",
            "Check each lead's scope before reviewing its canonical source.",
        )
    return _context_payload(
        {
            "query": query,
            "domain_resolution": resolution,
            "query_interpretation": interpretation,
            "verified_coverage": coverage,
            "verified": verified,
            "legacy": legacy,
            "leads": leads,
            "warning_details": warnings,
            "include_discovery": include_discovery,
            "auto_discovery": auto_discovery,
            "verified_domain_relaxed": verified_relaxed,
            "discovery_domain_relaxed": discovery_relaxed,
        }
    )


def main(argv: Sequence[str] | None = None) -> int:
    configure_utf8_streams()
    arguments = parse_args(argv)
    context = build_context(
        query=arguments.query,
        domain=arguments.domain,
        limit=arguments.limit,
        maximum=arguments.max_characters,
        include_discovery=arguments.include_discovery,
        pack=arguments.pack,
    )
    if arguments.as_json:
        print(json.dumps(context, ensure_ascii=False, indent=2, sort_keys=True))
    else:
        print(render_markdown(context))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
