import re
from datetime import datetime
from typing import BinaryIO, TextIO, Union

from parsers import (
    detect_participants,
    enrich_message as _enrich_base,
    extract_contact_name,
    parse_chat_export,
)

# Re-export for backwards compatibility
parse_whatsapp_export = lambda source: parse_chat_export(source, "whatsapp")[0]

# Collapse elongated letters so stretched spellings match their normal forms:
# "youuuu" -> "you", "loveee" -> "love", "sooo" -> "so". Used only for matching,
# never for what's displayed on the card.
_ELONGATION_RE = re.compile(r"(.)\1{2,}")


def _normalize_text(text: str) -> str:
    return _ELONGATION_RE.sub(r"\1", text.lower())


EXCLUDE_PHRASES = [
    "would love", "i'd love", "id love", "if you'd love", "you'd love",
    "love to", "love it", "love this", "love that", "love the pic",
    "love the photo", "love these", "love those",
    "love them", "love him", "love her",
    "i love them", "i love him", "i love her",
    "love stuff", "love things",
    "loveeee", "loveee", "lovee",
    "lovely", "with love", "lots of love", "sending love",
    "make love", "making love", "love island",
    "don't love", "didn't love", "not sure i love",
    "sad", "conflicting", "triggering", "bummer", "pity", "pain",
]

# Messages that never stand alone on a card (vague pronouns / filler reactions).
HARD_REJECT_PATTERNS = [
    re.compile(r"\bi\s+love\s+(it|this|that|them|him|her)\b", re.IGNORECASE),
    re.compile(
        r"^\s*(?:i\s+)?love\s+(it|this|that|them|him|her)\s*[.!?…]*\s*$",
        re.IGNORECASE,
    ),
    re.compile(r"^\s*lovee+\s*[.!?…]*\s*$", re.IGNORECASE),
    # Group / plural address — not the intimate 1:1 "I love you" this card is for.
    re.compile(
        r"\blove\s+(?:you|u|ya|yous)\s+(?:guys?|all|both|two|lot|lots|everyone|everybody)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\blove\s+(?:y'?all|yous|everyone|everybody)\b", re.IGNORECASE),
    re.compile(r"\blove\s+ya\s+guys?\b", re.IGNORECASE),
]

EACH_OTHER_PATTERNS = [
    re.compile(r"\blove\s+you\b", re.IGNORECASE),
    re.compile(r"\blove\s+u\b", re.IGNORECASE),
    re.compile(r"\bi\s+love\s+you\b", re.IGNORECASE),
    re.compile(r"\blove\s+how\s+you\b", re.IGNORECASE),
    re.compile(r"\blove\s+that\s+you\b", re.IGNORECASE),
    re.compile(r"\blove\s+your\b", re.IGNORECASE),
    re.compile(r"\blove\s+being\s+with\s+you\b", re.IGNORECASE),
    re.compile(r"\blove\s+spending\s+time\s+with\s+you\b", re.IGNORECASE),
]

THINGS_PATTERNS = [
    re.compile(r"\bi\s+love\s+(?:the\s+|my\s+|our\s+)?[a-z]", re.IGNORECASE),
    re.compile(r"\blove\s+(?:going|eating|looking|watching|visiting|having)\b", re.IGNORECASE),
    re.compile(
        r"\blove\s+(?:mornings?|dinners?|food|stars?|rain|thunderstorms?|parks?|"
        r"restaurants?|coffee|music|films?|movies?|walks?|travelling?|traveling?)\b",
        re.IGNORECASE,
    ),
]

MAX_WORDS = 40
MIN_WORDS = 3
MIN_SCORE = 2


def _parse_timestamp(raw: str) -> datetime | None:
    from parsers import _parse_timestamp as pt
    return pt(raw)


def _format_date_separator(dt: datetime) -> str:
    return dt.strftime(f"%A, {dt.day} %B %Y")


def _format_time(dt: datetime) -> str:
    return dt.strftime("%H:%M")


def is_hard_reject(text: str) -> bool:
    """True for vague love lines that convey nothing on their own."""
    normalized = _normalize_text(text)
    for pattern in HARD_REJECT_PATTERNS:
        if pattern.search(normalized):
            return True
    return False


def score_message(text: str) -> int:
    lower = _normalize_text(text)
    score = 0

    if not re.search(r"\blove\b", lower):
        return -10

    if is_hard_reject(text):
        return -10

    for pattern in EACH_OTHER_PATTERNS:
        if pattern.search(lower):
            score += 3

    for pattern in THINGS_PATTERNS:
        if pattern.search(lower):
            score += 2

    if re.search(r"\bi\s+love\b", lower):
        score += 2

    if re.search(r"\blove\s+[a-z]{3,}\b", lower):
        score += 1

    for phrase in EXCLUDE_PHRASES:
        if phrase in lower:
            score -= 3

    if re.search(r"\blove\s+it\b|\blove\s+this\b|\blove\s+that\b|\blove\s+them\b|\blove\s+him\b|\blove\s+her\b", lower):
        score -= 3

    if re.search(r"\blovely\b|\bloving\b|\bloved\b", lower):
        score -= 2

    return score


def categorize_message(text: str) -> str:
    lower = _normalize_text(text)
    for pattern in EACH_OTHER_PATTERNS:
        if pattern.search(lower):
            return "each_other"
    return "things"


def is_valid_message(msg: dict) -> bool:
    text = msg["message"]
    words = text.split()
    if len(words) < MIN_WORDS or len(words) > MAX_WORDS:
        return False
    if "<media omitted>" in text.lower():
        return False
    if is_hard_reject(text):
        return False
    return score_message(text) >= MIN_SCORE


def enrich_message(msg: dict) -> dict:
    parsed = _parse_timestamp(msg["timestamp"])
    base = _enrich_base(msg)
    return {
        **base,
        "score": score_message(msg["message"]),
        "category": categorize_message(msg["message"]),
    }


# A printed 5x7 card can only show ~50-80 legible bubbles, and the browser-side
# fitter trims further to fit. Storing/serving thousands of messages just makes
# the payload huge and the client render slow, so cap each category to its best-
# scoring subset. "things" (I love the cinema/the moon…) carry the front page, so
# they get the larger share; "each_other" (I love you…) fill their own page.
MAX_THINGS = 90
MAX_EACH_OTHER = 60


def _cap_by_score(messages: list[dict], limit: int) -> list[dict]:
    """Keep the highest-scoring messages, preserving chronological order."""
    if len(messages) <= limit:
        return messages
    ranked = sorted(range(len(messages)), key=lambda i: (-messages[i].get("score", 0), i))
    keep = set(ranked[:limit])
    return [m for i, m in enumerate(messages) if i in keep]


def process_chat(
    source: Union[str, TextIO, BinaryIO],
    receiver_name: str | None = None,
    contact_name: str | None = None,
    platform: str = "auto",
) -> dict:
    """Full pipeline: parse, filter, sort, and package card data."""
    raw_messages, resolved_platform = parse_chat_export(source, platform)
    participants = detect_participants(raw_messages)

    if not receiver_name and len(participants) == 2:
        receiver_name = participants[0]

    if not contact_name and receiver_name and len(participants) == 2:
        contact_name = next((p for p in participants if p != receiver_name), participants[-1])
    elif not contact_name and participants:
        contact_name = participants[0]

    filtered = [enrich_message(msg) for msg in raw_messages if is_valid_message(msg)]
    filtered.sort(key=lambda m: m["sort_key"])

    # Cap each category independently so "I love you" can't crowd out the variety
    # of "things they love" (which the front page is built from).
    things = _cap_by_score([m for m in filtered if m["category"] == "things"], MAX_THINGS)
    each_other = _cap_by_score([m for m in filtered if m["category"] == "each_other"], MAX_EACH_OTHER)

    # Rebuild the combined list (used by the "mix in" option) in chronological order.
    kept = {id(m) for m in things} | {id(m) for m in each_other}
    filtered = [m for m in filtered if id(m) in kept]

    return {
        "receiver_name": receiver_name or "",
        "contact_name": contact_name or "Chat",
        "participants": participants,
        "platform": resolved_platform,
        "messages": filtered,
        "things": things,
        "each_other": each_other,
        "total_count": len(filtered),
        "things_count": len(things),
        "each_other_count": len(each_other),
    }


def process_chat_file(file_path: str, receiver_name: str | None = None, contact_name: str | None = None) -> dict:
    return process_chat(file_path, receiver_name=receiver_name, contact_name=contact_name)


if __name__ == "__main__":
    import json

    file_name = "WhatsApp Chat with Kim Butler.txt"
    output_file = "extracted_messages.json"

    print("Extracting and filtering messages...")
    result = process_chat_file(file_name, receiver_name="Kim Butler")

    if result["messages"]:
        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(result["messages"], f, indent=4, ensure_ascii=False)
        print(
            f"Success! Saved {result['total_count']} messages "
            f"({result['things_count']} things, {result['each_other_count']} each other) "
            f"to '{output_file}'."
        )
    else:
        print("No messages survived the filter.")

    input("\nPress Enter to exit...")
