"""Shared text-normalization helpers used by the matching algorithms."""

import re

_SPECIAL_CHARS: dict[str, str] = {"+": "-plus", "#": "-sharp", ".": ""}
_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_WS = re.compile(r"\s+")


def normalize_skill(name: str) -> str:
    """Normalize a skill name into a stable slug.

    >>> normalize_skill("REST API")
    'rest-api'
    >>> normalize_skill("C#")
    'c-sharp'
    >>> normalize_skill("Node.js")
    'nodejs'
    """
    text = name.strip().lower()
    for char, replacement in _SPECIAL_CHARS.items():
        text = text.replace(char, replacement)
    return _NON_ALNUM.sub("-", text).strip("-")


def normalize_text(text: str) -> str:
    """Lowercase and collapse whitespace — for fuzzy text comparisons."""
    return _WS.sub(" ", text.strip().lower())


def unique_preserving_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        key = item.lower()
        if key not in seen:
            seen.add(key)
            result.append(item)
    return result
