import re


# Clause categories and keywords used for initial identification
CLAUSE_KEYWORDS = {
    "Termination": [
        "terminate", "termination", "terminate this agreement",
        "notice period", "breach"
    ],
    "Payment": [
        "payment", "fee", "fees", "invoice", "compensation",
        "amount payable", "salary"
    ],
    "Confidentiality": [
        "confidential", "non-disclosure", "disclose",
        "confidential information"
    ],
    "Liability": [
        "liable", "liability", "damages", "indemnify",
        "indemnification", "loss"
    ]
}


# Risk indicators used by the LexGuard analysis engine
RISK_INDICATORS = {
    "High": {
        "keywords": [
            "unlimited liability",
            "sole discretion",
            "without notice",
            "immediately terminate",
            "indemnify and hold harmless",
            "all damages"
        ],
        "score": 30
    },
    "Medium": {
        "keywords": [
            "penalty",
            "liable for damages",
            "terminate",
            "breach",
            "compensation"
        ],
        "score": 15
    }
}


def split_into_segments(text):
    """Split document into meaningful sentences or paragraphs."""
    segments = re.split(r'(?<=[.!?])\s+|\n+', text)

    return [
        segment.strip()
        for segment in segments
        if len(segment.strip()) > 25
    ]


def identify_category(text):
    """Identify the most relevant legal clause category."""
    text_lower = text.lower()

    for category, keywords in CLAUSE_KEYWORDS.items():
        if any(keyword in text_lower for keyword in keywords):
            return category

    return "General"


def get_recommendation(risk_level):
    """Provide an actionable recommendation based on risk level."""

    recommendations = {
        "High": (
            "This clause may create a significant obligation or imbalance. "
            "Consider negotiation or professional legal review before accepting it."
        ),
        "Medium": (
            "Review this clause carefully and understand the obligations "
            "or consequences before accepting the agreement."
        ),
        "Low": (
            "No significant risk indicator was detected. Review this clause "
            "along with the complete agreement for full context."
        )
    }

    return recommendations.get(
        risk_level,
        "Review this clause in the context of the complete document."
    )


def analyze_risk(segment):
    """
    Analyze a segment for potential risk indicators.
    Returns risk level, score, explanation and recommendation.
    """
    text_lower = segment.lower()

    # Check High risk first
    for keyword in RISK_INDICATORS["High"]["keywords"]:
        if keyword in text_lower:
            risk_level = "High"

            return {
                "risk_level": risk_level,
                "risk_score": RISK_INDICATORS["High"]["score"],
                "trigger": keyword,
                "reason": (
                    f'The phrase "{keyword}" may create a significant '
                    "obligation or imbalance for one of the parties."
                ),
                "recommendation": get_recommendation(risk_level)
            }

    # Check Medium risk
    for keyword in RISK_INDICATORS["Medium"]["keywords"]:
        if keyword in text_lower:
            risk_level = "Medium"

            return {
                "risk_level": risk_level,
                "risk_score": RISK_INDICATORS["Medium"]["score"],
                "trigger": keyword,
                "reason": (
                    f'The phrase "{keyword}" may require careful review '
                    "because it can create contractual obligations or consequences."
                ),
                "recommendation": get_recommendation(risk_level)
            }

    # No significant predefined risk found
    risk_level = "Low"

    return {
        "risk_level": risk_level,
        "risk_score": 0,
        "trigger": None,
        "reason": "No major predefined risk indicator was detected in this segment.",
        "recommendation": get_recommendation(risk_level)
    }


def analyze_document(text):
    """Main LexGuard AI document analysis function."""

    segments = split_into_segments(text)
    results = []
    total_score = 0

    for segment in segments:
        category = identify_category(segment)
        risk = analyze_risk(segment)

        # Keep relevant legal or risk-related segments
        if category != "General" or risk["risk_score"] > 0:

            results.append({
                "clause": segment,
                "category": category,
                "risk_level": risk["risk_level"],
                "risk_score": risk["risk_score"],
                "trigger": risk["trigger"],
                "reason": risk["reason"],
                "recommendation": risk["recommendation"]
            })

            total_score += risk["risk_score"]

    # Keep final score between 0 and 100
    overall_score = min(total_score, 100)

    if overall_score >= 60:
        overall_level = "High"
    elif overall_score >= 25:
        overall_level = "Medium"
    else:
        overall_level = "Low"

    return {
        "overall_risk_score": overall_score,
        "overall_risk_level": overall_level,
        "clauses_analyzed": len(results),
        "analysis_results": results
    }