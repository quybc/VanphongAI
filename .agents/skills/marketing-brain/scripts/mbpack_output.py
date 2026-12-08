from __future__ import annotations

import re
from typing import Any

from mbpack_codec import normalized_tokens


def collect_metadata_values(value: Any, values: set[str]) -> None:
    if isinstance(value, str):
        normalized = " ".join(value.strip().strip("\"'").split())
        if 3 <= len(normalized) <= 500:
            values.add(normalized)
        return
    if isinstance(value, dict):
        for nested in value.values():
            collect_metadata_values(nested, values)
        return
    if isinstance(value, (list, tuple)):
        for nested in value:
            collect_metadata_values(nested, values)


def label_variants(value: str) -> set[str]:
    cleaned = value.lstrip("- \u00a0")
    variants = {value, cleaned}
    if "://" in value:
        return variants
    stem = re.sub(r"\.(?:md|pdf|txt|docx?|epub)\Z", "", value, flags=re.IGNORECASE)
    variants.add(stem)
    unnumbered = re.sub(r"^\s*\d{1,4}[-_.\s]+", "", stem)
    variants.add(unnumbered)
    if " - " in unnumbered:
        trailing = unnumbered.rsplit(" - ", 1)[1].strip()
        if 3 <= len(trailing) <= 120:
            variants.add(trailing)
        without_parenthetical = re.sub(r"\s*\([^()]+\)\s*\Z", "", trailing)
        if 3 <= len(without_parenthetical) <= 120:
            variants.add(without_parenthetical)
    variants.update(
        match.strip()
        for match in re.findall(r"\(([^()]{3,120})\)", unnumbered)
    )
    comma_parts = [part.strip() for part in cleaned.split(",")]
    if 2 <= len(comma_parts) <= 5:
        variants.update(part for part in comma_parts if 3 <= len(part) <= 120)
    return {item for item in variants if 3 <= len(item) <= 500}


def source_metadata_values(provenance: dict[str, Any]) -> list[str]:
    values: set[str] = set()
    collect_metadata_values(provenance.get("bibliography"), values)
    title_signal = provenance.get("title_signal")
    if isinstance(title_signal, dict):
        for field in ("declared", "body"):
            collect_metadata_values(title_signal.get(field), values)
    for field in ("primary_source_url", "source_urls"):
        collect_metadata_values(provenance.get(field), values)
    collect_metadata_values(
        provenance.get("bibliographic_preamble_lines"),
        values,
    )
    expanded: set[str] = set()
    for value in values:
        expanded.update(label_variants(value))
    return sorted(expanded, key=lambda item: (-len(item), item.casefold()))[:64]


def source_author_stems(provenance: dict[str, Any]) -> list[str]:
    author_values: set[str] = set()
    bibliography = provenance.get("bibliography")
    if isinstance(bibliography, dict):
        for field in ("author", "authors", "creator", "creators"):
            collect_metadata_values(bibliography.get(field), author_values)
    title_signal = provenance.get("title_signal")
    if isinstance(title_signal, dict):
        body_signal = title_signal.get("body")
        if isinstance(body_signal, str) and "," in body_signal:
            author_values.add(body_signal)
    preamble_lines = provenance.get("bibliographic_preamble_lines")
    if isinstance(preamble_lines, list) and preamble_lines:
        first_line = preamble_lines[0]
        if isinstance(first_line, str) and "," in first_line:
            author_values.add(first_line)
    stems: set[str] = set()
    for value in author_values:
        for token in re.findall(r"[^\W\d_]{5,}", value, re.UNICODE):
            root_size = max(5, len(token) - 2)
            stems.add(token[:root_size])
    return sorted(stems, key=lambda item: (-len(item), item.casefold()))


def mask_source_metadata(text: str, provenance: dict[str, Any]) -> str:
    masked = text
    for value in source_metadata_values(provenance):
        pattern = re.compile(
            r"\s+".join(re.escape(part) for part in value.split()),
            re.IGNORECASE,
        )
        masked = pattern.sub("[HIDDEN_SOURCE_METADATA]", masked)
    for stem in source_author_stems(provenance):
        pattern = re.compile(
            rf"(?<![\w\[]){re.escape(stem)}[\w-]*",
            re.IGNORECASE,
        )
        masked = pattern.sub("[HIDDEN_SOURCE_AUTHOR]", masked)
    return masked


def query_anchor(text: str, query: str) -> int:
    folded = text.casefold()
    tokens = sorted(set(normalized_tokens(query)), key=lambda item: (-len(item), item))
    for token in tokens:
        position = folded.find(token.casefold())
        if position >= 0:
            return position
    return 0


def centered_excerpt(text: str, query: str, maximum: int) -> str:
    stripped = text.strip()
    if len(stripped) <= maximum:
        return stripped
    anchor = query_anchor(stripped, query)
    start = max(0, anchor - maximum // 3)
    if start:
        boundary = stripped.find(" ", start, min(len(stripped), start + 80))
        if boundary >= 0:
            start = boundary + 1
    prefix = "..." if start else ""
    available = maximum - len(prefix) - 3
    end = min(len(stripped), start + max(1, available))
    if end < len(stripped):
        boundary = stripped.rfind(" ", start + available * 3 // 4, end)
        if boundary > start:
            end = boundary
    suffix = "..." if end < len(stripped) else ""
    return prefix + stripped[start:end].strip() + suffix
