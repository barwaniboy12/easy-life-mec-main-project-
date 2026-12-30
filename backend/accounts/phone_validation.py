"""Shared Oman telephone number format for Easy Life.

Supports mobile and fixed-line ranges in the published Oman national
numbering plan. Format validation does not verify ownership.
"""

import re

PHONE_ERROR = (
    "Enter a valid Omani phone number (8 digits, optionally starting with +968)."
)
LOCAL_PHONE_PATTERN = (
    r"(?:90[1-9][0-9]{5}|9[1-9][0-9]{6}|7[12456789][0-9]{6}|2[1-6][0-9]{6})"
)
PHONE_PATTERN = re.compile(r"(?:\+968)?" + LOCAL_PHONE_PATTERN)


def normalize_omani_phone(value):
    """Return the +968 format or raise ValueError for invalid input."""
    if not isinstance(value, str) or not PHONE_PATTERN.fullmatch(value):
        raise ValueError(PHONE_ERROR)
    return value if value.startswith("+968") else "+968" + value


def existing_omani_phone(value):
    """Safely handle legacy accounts with missing or invalid phone numbers."""
    try:
        return normalize_omani_phone(value)
    except ValueError:
        return None
