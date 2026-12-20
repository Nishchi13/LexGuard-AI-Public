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
    # Three High clauses: 1 - 0.7^3 = 0.657
    assert analysis["overall_risk_score"] == 66
    assert analysis["overall_risk_level"] == "High"


def test_score_grows_but_stays_below_100():
    def score(n):
        text = "\n".join(
            f"Clause {i}: the vendor accepts unlimited liability for every claim." for i in range(n)
        )
        return analyze_document(text)["overall_risk_score"]

    assert score(1) == 30
    assert score(2) == 51
    assert score(4) < score(6) < 100


def test_plain_termination_is_not_a_risk():
    result = analyze_risk("Either party may terminate this agreement with 60 days written notice.")
    assert result["risk_level"] == "Low"
    assert identify_category("Either party may terminate this agreement.") == "Termination"


def test_hindi_clauses_are_detected():
    text = (
        "ग्राहक अपने एकमात्र विवेक से बिना किसी सूचना के इस अनुबंध को समाप्त कर सकता है। "
        "ग्राहक प्रत्येक चालान का भुगतान 30 दिनों के भीतर करेगा। "
        "देरी होने पर ठेकेदार को कुल शुल्क का 2% जुर्माना देना होगा।"
    )
    analysis = analyze_document(text)
    assert analysis["language"] == "hi"
    results = analysis["analysis_results"]
    assert len(results) == 3
    assert results[0]["category"] == "Termination"
    assert results[0]["risk_level"] == "High"
    assert results[0]["trigger"] == "एकमात्र विवेक"
    assert results[1]["category"] == "Payment"
    assert results[1]["risk_level"] == "Low"
    assert results[2]["risk_level"] == "Medium"


def test_kannada_clauses_are_detected():
    text = (
        "ಗುತ್ತಿಗೆದಾರರು ಅಪರಿಮಿತ ಹೊಣೆಗಾರಿಕೆಯನ್ನು ಒಪ್ಪಿಕೊಳ್ಳುತ್ತಾರೆ.\n"
        "ಗ್ರಾಹಕರು ಪ್ರತಿ ಸರಕುಪಟ್ಟಿಯನ್ನು 30 ದಿನಗಳಲ್ಲಿ ಪಾವತಿಸಬೇಕು.\n"
        "ಗುತ್ತಿಗೆದಾರರು ಎಲ್ಲಾ ಗೌಪ್ಯ ಮಾಹಿತಿಯನ್ನು ರಹಸ್ಯವಾಗಿಡಬೇಕು.\n"
    )
    analysis = analyze_document(text)
    assert analysis["language"] == "kn"
    results = analysis["analysis_results"]
    assert [r["category"] for r in results] == ["Liability", "Payment", "Confidentiality"]
    assert results[0]["risk_level"] == "High"
    assert analysis["overall_risk_score"] == 30
    assert results[0]["suggestion"].startswith("ಈ ಒಪ್ಪಂದದ")


def test_english_document_language():
    analysis = analyze_document("The supplier accepts unlimited liability for any claim.")
    assert analysis["language"] == "en"


def test_marathi_tamil_telugu_detection():
    assert analyze_document("भाडेकरू दरमहा भाडे भरेल आणि करार अकरा महिन्यांचा आहे.")["language"] == "mr"
    assert analyze_document("வாடகைதாரர் ஒவ்வொரு மாதமும் வாடகை செலுத்த வேண்டும்.")["language"] == "ta"
    assert analyze_document("అద్దెదారు ప్రతి నెలా అద్దె చెల్లించాలి.")["language"] == "te"


def test_document_type_rules():
    rent = (
        "The tenant shall pay rent to the landlord on the first day of every month.\n"
        "The landlord may enter the premises at any time to inspect the property.\n"
        "The security deposit shall not be refunded if the tenant leaves early.\n"
    )
    analysis = analyze_document(rent)
    assert analysis["document_type"] == "rent"
    rules = [r["rule"] for r in analysis["analysis_results"]]
    assert "entry_any_time" in rules and "deposit_forfeit" in rules

    # The same clause is not flagged as a rent risk in a general document.
    general = analyze_document(rent, doc_type="general")
    assert "deposit_forfeit" not in [r["rule"] for r in general["analysis_results"]]


def test_loan_rules():
    text = (
        "The borrower shall repay the loan in monthly EMI instalments to the lender.\n"
        "Overdue amounts attract penal interest of 4% per month.\n"
        "The lender may repossess the vehicle after one missed EMI.\n"
    )
    analysis = analyze_document(text)
    assert analysis["document_type"] == "loan"
    assert [r["risk_level"] for r in analysis["analysis_results"]][1:] == ["High", "High"]


def test_samples_in_every_language_agree():
    """The website's sample contract gives the same findings in every language."""
    import re
    from pathlib import Path

    source = (Path(__file__).resolve().parents[2] / "frontend" / "src" / "sampleContract.js").read_text()
    results = {}
    for language in ("en", "hi", "kn", "ta", "te", "mr"):
        match = re.search(language + r': \{\s*title: "[^"]*",\s*text: `(.*?)`', source, re.S)
        analysis = analyze_document(match.group(1))
        assert analysis["language"] == language
        results[language] = [(r["risk_level"], r["rule"]) for r in analysis["analysis_results"]]
    assert all(found == results["en"] for found in results.values())
