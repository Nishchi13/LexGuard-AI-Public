from analyzer import analyze_document, analyze_risk, identify_category


def test_high_risk_phrase_is_detected():
    result = analyze_risk("The supplier accepts unlimited liability for any claim.")
    assert result["risk_level"] == "High"
    assert result["trigger"] == "unlimited liability"
    assert result["risk_score"] == 30


def test_medium_risk_phrase_is_detected():
    result = analyze_risk("A late delivery will incur a penalty of five percent.")
    assert result["risk_level"] == "Medium"


def test_plain_sentence_is_low_risk():
    result = analyze_risk("This agreement is written in the English language.")
    assert result["risk_level"] == "Low"
    assert result["trigger"] is None


def test_category_identification():
    assert identify_category("All invoices are payable within 30 days.") == "Payment"
    assert identify_category("Keep all confidential information secret.") == "Confidentiality"
    assert identify_category("The weather was pleasant that day.") == "General"


def test_document_score_and_level():
    text = (
        "The company may immediately terminate this agreement without notice.\n"
        "The contractor shall indemnify and hold harmless the company from all damages.\n"
        "The contractor accepts unlimited liability for any breach.\n"
    )
    analysis = analyze_document(text)
    assert analysis["clauses_analyzed"] == 3
    assert analysis["overall_risk_score"] == 90
    assert analysis["overall_risk_level"] == "High"


def test_score_is_capped_at_100():
    text = "\n".join(
        f"Clause {i}: the vendor accepts unlimited liability for every claim." for i in range(6)
    )
    assert analyze_document(text)["overall_risk_score"] == 100
