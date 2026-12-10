"""Fraud detection for job postings (rule-based, initial approach).

Screens a posting's text and salary fields for well-known scam patterns:

    * payment requests      (fees, deposits, money transfers)
    * guaranteed income     (effortless/100% guaranteed earnings)
    * salary anomaly        (high pay with zero required experience)
    * off-platform contact  (pushes the conversation off the platform)
    * urgency pressure      (artificial "act now" tactics)

Each triggered rule adds its weight to a 0-100 risk score; a score at or
above the threshold flags the posting for HUMAN review. This is
decision-support only — a flag never rejects a posting automatically.

Upgrade path: anomaly detection / a supervised classifier trained on
confirmed-fraud reports and moderator decisions.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# Score at or above this → is_suspicious (one strong signal, or two weak
# ones: off_platform 25 + urgency 15 = 40).
SUSPICION_THRESHOLD = 40.0

# Monthly-equivalent salary (NPR) with zero required years of experience
# that is treated as implausible for a legitimate entry-level listing.
SALARY_NO_EXPERIENCE_MONTHLY = 150_000

PAYMENT_RE = re.compile(
    r"(?:registration|application|security|processing|training|visa)\s+fee"
    r"|\bpay\s+(?:a\s+|the\s+|your\s+)?(?:fee|deposit|money)\b"
    r"|\b(?:send|transfer)\s+(?:us\s+)?money\b"
    r"|\bmoney\s+order\b|\bwestern\s+union\b|\bmoneygram\b"
    r"|\bsecurity\s+deposit\b|\badvance\s+fee\b",
    re.IGNORECASE,
)

GUARANTEED_RE = re.compile(
    r"\bguaranteed\s+(?:income|salary|earnings|profit|payment)"
    r"|\bearn\s+[\d,]+\s*(?:per|a|each)\s+day\b"
    r"|\b100\s*%\s+(?:guaranteed|profit)\b"
    r"|\bget\s+rich\s+quick\b"
    r"|\beasy\s+money\b",
    re.IGNORECASE,
)

OFF_PLATFORM_RE = re.compile(
    r"(?:only|just)\s+(?:on|via)\s+(?:whatsapp|telegram|viber|imo)"
    r"|(?:whatsapp|telegram|viber)\s+(?:us|only|chat)"
    r"|(?:message|contact|ping|reach)\s+(?:us|me)\s+on\s+(?:whatsapp|telegram|viber|imo)",
    re.IGNORECASE,
)

URGENCY_RE = re.compile(
    r"\bact\s+now\b|\blimited\s+time\b|\bdon'?t\s+miss\b|\bhurry\b"
    r"|\blast\s+chance\b|\boffer\s+valid\s+(?:till|until)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class FraudRule:
    id: str
    label: str
    weight: float


# Text rules — evidence is the matched snippet captured at screening time.
TEXT_RULES: tuple[FraudRule, ...] = (
    FraudRule("payment_request", "Asks the candidate to pay money", 45.0),
    FraudRule("guaranteed_income", "Promises guaranteed or effortless income", 40.0),
    FraudRule("off_platform_contact", "Pushes contact off the platform", 25.0),
    FraudRule("urgency_pressure", "Uses artificial urgency tactics", 15.0),
)


@dataclass(frozen=True)
class TriggeredRule:
    id: str
    label: str
    weight: float
    evidence: str


@dataclass
class FraudScreenResult:
    risk_score: float  # 0-100
    is_suspicious: bool
    triggered: list[TriggeredRule]
    explanation: str


def _monthly_equivalent(salary: float, period: str) -> float:
    if period == "hour":
        return salary * 8 * 22  # standard full-time month
    if period == "year":
        return salary / 12.0
    return salary


def screen_posting(
    title: str,
    description: str,
    *,
    salary_min: int | None = None,
    salary_period: str = "month",
    min_experience_years: int = 0,
    threshold: float = SUSPICION_THRESHOLD,
) -> FraudScreenResult:
    """Score one job posting for scam signals. Explainable by design:
    every point traces back to a named rule with its matched evidence."""
    text = f"{title}\n{description}"
    triggered: list[TriggeredRule] = []

    patterns = {
        "payment_request": PAYMENT_RE,
        "guaranteed_income": GUARANTEED_RE,
        "off_platform_contact": OFF_PLATFORM_RE,
        "urgency_pressure": URGENCY_RE,
    }
    for rule in TEXT_RULES:
        match = patterns[rule.id].search(text)
        if match:
            triggered.append(
                TriggeredRule(
                    id=rule.id,
                    label=rule.label,
                    weight=rule.weight,
                    evidence=match.group(0),
                )
            )

    # Salary anomaly: a generous guaranteed minimum with no experience
    # requirement is the classic "too good to be true" entry-level lure.
    if salary_min is not None and min_experience_years == 0:
        monthly = _monthly_equivalent(float(salary_min), salary_period)
        if monthly >= SALARY_NO_EXPERIENCE_MONTHLY:
            triggered.append(
                TriggeredRule(
                    id="salary_without_experience",
                    label="High salary with no experience required",
                    weight=40.0,
                    evidence=(
                        f"{salary_min:g}/{salary_period} (≈{monthly:,.0f}/month) "
                        f"at 0 required years"
                    ),
                )
            )

    risk_score = min(100.0, sum(item.weight for item in triggered))
    is_suspicious = risk_score >= threshold

    if triggered:
        labels = "; ".join(item.label for item in triggered)
        explanation = (
            f"{len(triggered)} fraud signal(s) triggered (risk {risk_score:.0f}/100 "
            f"≥ {threshold:g}): {labels}. Flag for manual review — do not "
            f"auto-reject."
        )
    else:
        explanation = (
            f"No fraud signals matched (risk {risk_score:.0f}/100 < {threshold:g})."
        )

    return FraudScreenResult(
        risk_score=risk_score,
        is_suspicious=is_suspicious,
        triggered=triggered,
        explanation=explanation,
    )
