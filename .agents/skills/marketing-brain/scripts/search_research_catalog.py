from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any


SKILL_ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = SKILL_ROOT / "assets" / "research-catalog.jsonl"
CHANNELS_PATH = SKILL_ROOT / "assets" / "source-channels.jsonl"
TOKEN_PATTERN = re.compile(r"[\w]+", re.UNICODE)
PRIORITY_BONUS = {"P0": 4, "P1": 3, "P2": 1, "P3": 0}


def normalize_limit(value: int) -> int:
    return max(1, min(value, 30))


def query_terms(value: str) -> set[str]:
    return {token.casefold() for token in TOKEN_PATTERN.findall(value) if len(token) > 1}


def _field_text(record: dict[str, Any], field: str) -> str:
    value = record.get(field, "")
    if isinstance(value, list):
        return " ".join(str(item) for item in value).casefold()
    return str(value).casefold()


def score_candidate(record: dict[str, Any], terms: set[str], query: str) -> int:
    weighted_fields = {
        "title": 5,
        "tags": 4,
        "domains": 4,
        "scope": 2,
        "why_valuable": 2,
        "publisher": 1,
        "limitations": 1,
    }
    score = PRIORITY_BONUS.get(str(record.get("priority")), 0)
    for field, weight in weighted_fields.items():
        searchable = _field_text(record, field)
        score += weight * sum(1 for term in terms if term in searchable)
    phrase = query.casefold().strip()
    if phrase and phrase in _field_text(record, "title"):
        score += 8
    return score


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    records: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                records.append(json.loads(line))
    return records


def normalize_source_channel(record: dict[str, Any]) -> dict[str, Any]:
    priority = {
        "F0_critical": "P0",
        "F1_fast": "P0",
        "F2_current": "P1",
        "F3_evergreen": "P2",
    }.get(str(record.get("freshness_class")), "P2")
    notes = str(record.get("notes", ""))
    return {
        "candidate_id": record.get("source_id"),
        "title": record.get("title"),
        "canonical_url": record.get("canonical_url"),
        "publisher": record.get("publisher"),
        "item_type": "source_channel",
        "domains": record.get("domains", []),
        "languages": record.get("languages", []),
        "tags": [record.get("source_type", "source_channel")],
        "scope": notes,
        "why_valuable": notes,
        "limitations": "Discovery channel only. Review the selected item before using a claim.",
        "priority": priority,
        "quality_score": None,
        "access_status": "varies",
        "retrieval_mode": "live_canonical",
        "rights_status": record.get("rights_status"),
        "verified_at": record.get("verified_at"),
        "review_status": "channel_verified",
    }


def read_catalog(
    path: Path = CATALOG_PATH,
    channels_path: Path = CHANNELS_PATH,
) -> list[dict[str, Any]]:
    candidates = _read_jsonl(path)
    channels = [normalize_source_channel(record) for record in _read_jsonl(channels_path)]
    return candidates + channels


def search_catalog(
    records: list[dict[str, Any]],
    query: str,
    limit: int,
    domain: str | None = None,
    item_type: str | None = None,
) -> list[dict[str, Any]]:
    terms = query_terms(query)
    matches: list[tuple[int, dict[str, Any]]] = []
    for record in records:
        if domain and domain not in record.get("domains", []):
            continue
        if item_type and item_type != record.get("item_type"):
            continue
        score = score_candidate(record, terms, query)
        if score > PRIORITY_BONUS.get(str(record.get("priority")), 0):
            result = dict(record)
            result["retrieval_score"] = score
            matches.append((score, result))
    matches.sort(
        key=lambda item: (
            -item[0],
            -int(item[1].get("quality_score") or 0),
            str(item[1].get("candidate_id", "")),
        )
    )
    return [record for _, record in matches[: normalize_limit(limit)]]


def render_markdown(records: list[dict[str, Any]]) -> str:
    if not records:
        return "No research catalog candidate matched the query."
    blocks = [
        "Catalog and channel results are discovery leads, not verified claims. Open the canonical source and review the selected item before use."
    ]
    for record in records:
        title = record.get("title", record.get("candidate_id", "Untitled"))
        url = record.get("canonical_url")
        label = f"[{title}]({url})" if url else str(title)
        quality_score = record.get("quality_score")
        score_label = quality_score if quality_score is not None else "not scored"
        blocks.append(
            "\n".join(
                [
                    f"## {record.get('candidate_id')}",
                    label,
                    f"Publisher: {record.get('publisher', '')}",
                    f"Type: {record.get('item_type', '')}",
                    f"Priority: {record.get('priority', '')}; review score: {score_label}",
                    f"Access: {record.get('access_status', '')}; retrieval: {record.get('retrieval_mode', '')}",
                    f"Why useful: {record.get('why_valuable', '')}",
                    f"Limitations: {record.get('limitations', '')}",
                ]
            )
        )
    return "\n\n".join(blocks)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Search Marketing Brain research leads")
    parser.add_argument("--query", required=True)
    parser.add_argument("--domain")
    parser.add_argument("--item-type")
    parser.add_argument("--limit", type=int, default=8)
    parser.add_argument("--json", action="store_true", dest="as_json")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    records = search_catalog(
        read_catalog(),
        args.query,
        args.limit,
        domain=args.domain,
        item_type=args.item_type,
    )
    if args.as_json:
        json.dump(records, sys.stdout, ensure_ascii=False, indent=2)
        sys.stdout.write("\n")
    else:
        print(render_markdown(records))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
