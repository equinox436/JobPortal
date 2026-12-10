"""Fraud screening tests (rule-based, decision-support only).

Each rule must fire on its own scam pattern, stay silent on legitimate
postings, and the score must stay explainable and capped.
"""

from app.algorithms.fraud_detection import (
    SALARY_NO_EXPERIENCE_MONTHLY,
    SUSPICION_THRESHOLD,
    screen_posting,
)

CLEAN_POSTING = dict(
    title="Senior Backend Engineer",
    description=(
        "We are hiring a Senior Backend Engineer with 5+ years of "
        "experience in Python, Django and PostgreSQL. Salary NPR "
        "180,000-250,000 per month. Apply through our career portal."
    ),
    salary_min=180_000,
    salary_period="month",
    min_experience_years=5,
)


def test_clean_posting_scores_zero():
    result = screen_posting(**CLEAN_POSTING)
    assert result.risk_score == 0
    assert result.is_suspicious is False
    assert result.triggered == []
    assert "No fraud signals" in result.explanation


def test_payment_request_flags_posting():
    result = screen_posting(
        title="Application Officer - Immediate Hiring",
        description=(
            "Pay a registration fee of NPR 5,000 to process your "
            "application. Send money via eSewa to 9800000001."
        ),
    )
    assert result.is_suspicious is True
    ids = [item.id for item in result.triggered]
    assert "payment_request" in ids
    payment = next(item for item in result.triggered if item.id == "payment_request")
    assert payment.evidence  # matched snippet is captured
    assert result.risk_score >= SUSPICION_THRESHOLD


def test_guaranteed_income_flags_posting():
    result = screen_posting(
        title="Work From Home - Data Entry",
        description=(
            "Guaranteed income of NPR 50,000 per day! No experience "
            "needed, work just 2 hours. 100% guaranteed payments."
        ),
    )
    assert result.is_suspicious is True
    assert "guaranteed_income" in [item.id for item in result.triggered]


def test_off_platform_plus_urgency_cross_threshold():
    # Two weak signals (25 + 15) must reach the 40-point threshold.
    result = screen_posting(
        title="Marketing Executive (Urgent)",
        description=(
            "Only on Telegram: @jobsfast24. Message us on Telegram for "
            "the interview. Act now, limited time offer!"
        ),
    )
    ids = {item.id for item in result.triggered}
    assert ids == {"off_platform_contact", "urgency_pressure"}
    assert result.risk_score == 40.0
    assert result.is_suspicious is True


def test_salary_without_experience_flags_posting():
    result = screen_posting(
        title="No Experience Needed - Earn Big",
        description="No experience needed! Earn from home with our proven system.",
        salary_min=SALARY_NO_EXPERIENCE_MONTHLY,
        salary_period="month",
        min_experience_years=0,
    )
    assert "salary_without_experience" in [item.id for item in result.triggered]
    assert result.is_suspicious is True


def test_salary_anomaly_respects_experience_and_period():
    # Same generous salary is fine when experience is required…
    required = screen_posting(
        title="Quant Analyst",
        description="Quantitative analyst role.",
        salary_min=400_000,
        min_experience_years=5,
    )
    assert "salary_without_experience" not in [item.id for item in required.triggered]

    # …and an hourly rate below the monthly-equivalent bar is fine too.
    hourly = screen_posting(
        title="Part-time Cashier",
        description="Evening shifts, training provided on the job.",
        salary_min=350,
        salary_period="hour",
        min_experience_years=0,
    )
    assert "salary_without_experience" not in [item.id for item in hourly.triggered]
    assert hourly.is_suspicious is False


def test_score_is_capped_at_100():
    result = screen_posting(
        title="Too Good To Be True",
        description=(
            "Pay a registration fee to process your application. "
            "Guaranteed income of 100,000 per day! 100% guaranteed "
            "profit, get rich quick with easy money. Only on telegram, "
            "whatsapp us. Act now, hurry - last chance!"
        ),
        salary_min=900_000,
        min_experience_years=0,
    )
    assert result.risk_score == 100.0
    assert result.is_suspicious is True
    assert len(result.triggered) >= 5


def test_explanation_names_every_triggered_rule():
    result = screen_posting(
        title="Visa Processing Assistant",
        description=(
            "Western Union transfer for the visa processing fee is "
            "required before the interview. Act now!"
        ),
    )
    assert "Asks the candidate to pay money" in result.explanation
    assert "artificial urgency" in result.explanation
    # The human-in-the-loop posture is part of the explanation.
    assert "manual review" in result.explanation
    assert "do not auto-reject" in result.explanation
