"""LexGuard AI rule-based analysis engine.

Documents can be written in English, Hindi, Kannada, Tamil, Telugu or Marathi,
or mix them. Every rule lists its phrases per language, and the engine checks
all languages for every sentence.
"""

import math
import re
import unicodedata

from rewrites import suggest_rewrite

SUPPORTED_LANGUAGES = ("en", "hi", "kn", "ta", "te", "mr")

HIGH_SCORE = 30
MEDIUM_SCORE = 15


# ---------------------------------------------------------------------------
# Clause categories
# ---------------------------------------------------------------------------
CLAUSE_KEYWORDS = {
    "Termination": {
        "en": ["terminate", "termination", "notice period", "breach"],
        "hi": ["समाप्त", "समाप्ति", "नोटिस अवधि", "सूचना अवधि", "उल्लंघन", "रद्द"],
        "kn": ["ಕೊನೆಗೊಳಿಸ", "ಮುಕ್ತಾಯ", "ರದ್ದು", "ಸೂಚನಾ ಅವಧಿ", "ನೋಟಿಸ್ ಅವಧಿ", "ಉಲ್ಲಂಘನೆ"],
        "ta": ["முடிவுக்குக் கொண்டு", "முடிவுக்கு", "ரத்து", "அறிவிப்பு காலம்", "மீறல்"],
        "te": ["రద్దు", "ముగింపు", "ముగించ", "నోటీసు వ్యవధి", "ఉల్లంఘన"],
        "mr": ["संपुष्टात", "समाप्ती", "रद्द", "नोटीस कालावधी", "उल्लंघन"],
    },
    "Payment": {
        "en": ["payment", "fee", "fees", "invoice", "compensation", "amount payable",
               "salary", "rent", "interest", "emi", "deposit"],
        "hi": ["भुगतान", "शुल्क", "फीस", "चालान", "बीजक", "पारिश्रमिक", "मुआवजा",
               "मुआवज़ा", "वेतन", "देय राशि", "किराया", "ब्याज", "किस्त", "जमा राशि"],
        "kn": ["ಪಾವತಿ", "ಶುಲ್ಕ", "ಸರಕುಪಟ್ಟಿ", "ಬಿಲ್", "ಸಂಭಾವನೆ", "ವೇತನ", "ಸಂಬಳ",
               "ಬಾಡಿಗೆ", "ಬಡ್ಡಿ", "ಕಂತು", "ಠೇವಣಿ"],
        "ta": ["கட்டணம்", "செலுத்த", "விலைப்பட்டியல்", "ஊதியம்", "சம்பளம்", "வாடகை",
               "வட்டி", "தவணை", "வைப்புத்தொகை"],
        "te": ["చెల్లింపు", "చెల్లించ", "రుసుము", "ఇన్వాయిస్", "జీతం", "వేతనం", "అద్దె",
               "వడ్డీ", "వాయిదా", "డిపాజిట్"],
        "mr": ["देय", "भरणा", "शुल्क", "फी", "बीजक", "पगार", "वेतन", "मोबदला", "भाडे",
               "व्याज", "हप्ता", "अनामत"],
    },
    "Confidentiality": {
        "en": ["confidential", "non-disclosure", "disclose"],
        "hi": ["गोपनीय", "गोपनीयता", "प्रकट", "खुलासा", "गैर-प्रकटीकरण"],
        "kn": ["ಗೌಪ್ಯ", "ಬಹಿರಂಗ", "ರಹಸ್ಯ"],
        "ta": ["ரகசிய", "வெளிப்படுத்த"],
        "te": ["గోప్య", "బహిర్గత", "రహస్య"],
        "mr": ["गोपनीय", "उघड"],
    },
    "Liability": {
        "en": ["liable", "liability", "damages", "indemnify", "indemnification", "loss",
               "guarantee"],
        "hi": ["दायित्व", "उत्तरदायी", "जिम्मेदार", "ज़िम्मेदार", "क्षति", "हर्जाना",
               "हर्जाने", "क्षतिपूर्ति", "नुकसान", "हानि", "गारंटी"],
        "kn": ["ಹೊಣೆಗಾರಿಕೆ", "ಹೊಣೆ", "ಜವಾಬ್ದಾರ", "ನಷ್ಟ", "ಹಾನಿ", "ಖಾತರಿ"],
        "ta": ["பொறுப்ப", "சேதம்", "சேதங்", "இழப்பு", "இழப்பீடு", "உத்தரவாதம்"],
        "te": ["బాధ్యత", "నష్ట", "హాని", "హామీ"],
        "mr": ["दायित्व", "जबाबदार", "नुकसान", "हानी", "हमी"],
    },
}


# ---------------------------------------------------------------------------
# Risk rules. Each rule has an id (used for explanations and safer wording),
# a level, the document types it applies to (None = every document) and its
# phrases in each language.
# ---------------------------------------------------------------------------
RISK_RULES = [
    # --- High risk, every document ---
    {"id": "unlimited_liability", "level": "High", "types": None, "phrases": {
        "en": ["unlimited liability"],
        "hi": ["असीमित दायित्व", "असीमित देयता"],
        "kn": ["ಅಪರಿಮಿತ ಹೊಣೆಗಾರಿಕೆ", "ಅನಿಯಮಿತ ಹೊಣೆಗಾರಿಕೆ"],
        "ta": ["வரம்பற்ற பொறுப்ப"],
        "te": ["అపరిమిత బాధ్యత"],
        "mr": ["अमर्यादित दायित्व", "अमर्यादित जबाबदारी", "अमर्याद जबाबदारी"],
    }},
    {"id": "sole_discretion", "level": "High", "types": None, "phrases": {
        "en": ["sole discretion", "absolute discretion"],
        "hi": ["एकमात्र विवेक", "पूर्ण विवेक", "स्वविवेक"],
        "kn": ["ಸಂಪೂರ್ಣ ವಿವೇಚನೆ", "ಏಕೈಕ ವಿವೇಚನೆ", "ಸ್ವವಿವೇಚನೆ"],
        "ta": ["முழு விருப்புரிமை", "சொந்த விருப்பத்தின் பேரில்"],
        "te": ["పూర్తి విచక్షణ", "స్వవిచక్షణ", "స్వంత విచక్షణ"],
        "mr": ["स्वविवेक", "पूर्ण विवेक", "एकमेव विवेक"],
    }},
    {"id": "without_notice", "level": "High", "types": None, "phrases": {
        "en": ["without notice", "without prior notice"],
        "hi": ["बिना किसी सूचना", "बिना सूचना", "बिना नोटिस"],
        "kn": ["ಯಾವುದೇ ಸೂಚನೆ ನೀಡದೆ", "ಸೂಚನೆ ನೀಡದೆ", "ಸೂಚನೆ ಇಲ್ಲದೆ"],
        "ta": ["அறிவிப்பு இல்லாமல்", "முன்னறிவிப்பு இன்றி", "அறிவிப்பின்றி"],
        "te": ["నోటీసు లేకుండా", "ముందస్తు సమాచారం లేకుండా", "సమాచారం ఇవ్వకుండా"],
        "mr": ["सूचना न देता", "नोटीस न देता", "पूर्वसूचनेशिवाय"],
    }},
    {"id": "immediate_termination", "level": "High", "types": None, "phrases": {
        "en": ["immediately terminate", "terminate immediately"],
        "hi": ["तुरंत समाप्त", "तत्काल समाप्त"],
        "kn": ["ತಕ್ಷಣವೇ ಕೊನೆಗೊಳಿಸ", "ತಕ್ಷಣ ಕೊನೆಗೊಳಿಸ"],
        "ta": ["உடனடியாக முடிவுக்கு", "உடனடியாக ரத்து"],
        "te": ["వెంటనే రద్దు", "తక్షణమే రద్దు"],
        "mr": ["तात्काळ संपुष्टात", "ताबडतोब संपुष्टात", "तात्काळ रद्द"],
    }},
    {"id": "indemnity", "level": "High", "types": None, "phrases": {
        "en": ["indemnify and hold harmless", "hold harmless"],
        "hi": ["हानिरहित रख"],
        "kn": ["ಹಾನಿಯಿಂದ ರಕ್ಷಿಸ"],
        "ta": ["தீங்கில்லாமல் காக்க", "இழப்பீடு வழங்கி பாதுகாக்க"],
        "te": ["హాని లేకుండా కాపాడ", "నష్టపరిహారం చెల్లించి కాపాడ"],
        "mr": ["हानीपासून सुरक्षित ठेव", "नुकसानभरपाई देऊन सुरक्षित ठेव"],
    }},
    {"id": "all_damages", "level": "High", "types": None, "phrases": {
        "en": ["all damages", "any and all losses"],
        "hi": ["सभी क्षति", "सभी नुकसान"],
        "kn": ["ಎಲ್ಲಾ ನಷ್ಟ", "ಎಲ್ಲಾ ಹಾನಿ"],
        "ta": ["அனைத்து சேதங்", "அனைத்து இழப்பு"],
        "te": ["అన్ని నష్టా"],
        "mr": ["सर्व नुकसान"],
    }},
    {"id": "waiver_of_rights", "level": "High", "types": None, "phrases": {
        "en": ["waives all rights", "waive any right", "waives any claim", "waives all claims"],
        "hi": ["सभी अधिकारों का त्याग", "दावे का त्याग"],
        "kn": ["ಎಲ್ಲಾ ಹಕ್ಕುಗಳನ್ನು ಬಿಟ್ಟುಕೊಡ"],
        "ta": ["அனைத்து உரிமைகளையும் விட்டுக்கொடு"],
        "te": ["అన్ని హక్కులను వదులుకుంటు"],
        "mr": ["सर्व हक्क सोड"],
    }},

    # --- High risk, specific document types ---
    {"id": "deposit_forfeit", "level": "High", "types": ["rent"], "phrases": {
        "en": ["deposit shall be forfeited", "forfeit the security deposit",
               "deposit will not be refunded", "deposit shall not be refunded"],
        "hi": ["जमा राशि जब्त", "अग्रिम राशि जब्त", "जमा राशि वापस नहीं"],
        "kn": ["ಠೇವಣಿ ಮುಟ್ಟುಗೋಲು", "ಠೇವಣಿಯನ್ನು ಹಿಂತಿರುಗಿಸಲಾಗುವುದಿಲ್ಲ"],
        "ta": ["வைப்புத்தொகை பறிமுதல்", "வைப்புத்தொகை திருப்பித் தரப்படாது"],
        "te": ["డిపాజిట్ జప్తు", "డిపాజిట్ తిరిగి ఇవ్వబడదు"],
        "mr": ["अनामत रक्कम जप्त", "अनामत रक्कम परत केली जाणार नाही"],
    }},
    {"id": "non_compete", "level": "High", "types": ["employment"], "phrases": {
        "en": ["non-compete", "not to compete", "shall not work for any competitor"],
        "hi": ["गैर-प्रतिस्पर्धा", "किसी प्रतिस्पर्धी के लिए काम नहीं"],
        "kn": ["ಪ್ರತಿಸ್ಪರ್ಧಿ ಸಂಸ್ಥೆಯಲ್ಲಿ ಕೆಲಸ ಮಾಡಬಾರದು", "ಸ್ಪರ್ಧಾತ್ಮಕವಲ್ಲದ"],
        "ta": ["போட்டி நிறுவனத்தில் பணிபுரியக் கூடாது"],
        "te": ["పోటీ సంస్థలో పని చేయకూడదు"],
        "mr": ["स्पर्धक कंपनीत काम करणार नाही", "प्रतिस्पर्धी कंपनीत काम"],
    }},
    {"id": "service_bond", "level": "High", "types": ["employment"], "phrases": {
        "en": ["service bond", "training bond", "employment bond"],
        "hi": ["सेवा बांड", "सेवा बॉन्ड", "बॉन्ड राशि"],
        "kn": ["ಸೇವಾ ಬಾಂಡ್"],
        "ta": ["சேவை பத்திரம்", "பணி ஒப்பந்தப் பத்திரம்"],
        "te": ["సేవా బాండ్"],
        "mr": ["सेवा बाँड", "सेवा बंधपत्र"],
    }},
    {"id": "salary_withheld", "level": "High", "types": ["employment"], "phrases": {
        "en": ["withhold salary", "salary will be withheld", "salary shall be withheld",
               "forfeit salary", "forfeit the salary"],
        "hi": ["वेतन रोक"],
        "kn": ["ವೇತನ ತಡೆಹಿಡಿ", "ಸಂಬಳ ತಡೆಹಿಡಿ"],
        "ta": ["சம்பளம் நிறுத்தி வைக்க"],
        "te": ["జీతం నిలిపి"],
        "mr": ["पगार रोख"],
    }},
    {"id": "penal_interest", "level": "High", "types": ["loan"], "phrases": {
        "en": ["penal interest", "default interest"],
        "hi": ["दंडात्मक ब्याज", "दंड ब्याज"],
        "kn": ["ದಂಡ ಬಡ್ಡಿ"],
        "ta": ["அபராத வட்டி"],
        "te": ["జరిమానా వడ్డీ"],
        "mr": ["दंडात्मक व्याज", "दंड व्याज"],
    }},
    {"id": "personal_guarantee", "level": "High", "types": ["loan"], "phrases": {
        "en": ["personal guarantee", "personally liable", "jointly and severally"],
        "hi": ["व्यक्तिगत गारंटी", "व्यक्तिगत रूप से उत्तरदायी"],
        "kn": ["ವೈಯಕ್ತಿಕ ಖಾತರಿ"],
        "ta": ["தனிப்பட்ட உத்தரவாதம்"],
        "te": ["వ్యక్తిగత హామీ"],
        "mr": ["वैयक्तिक हमी"],
    }},
    {"id": "seize_assets", "level": "High", "types": ["loan"], "phrases": {
        "en": ["seize", "repossess"],
        "hi": ["जब्त कर", "कब्जा ले", "कब्ज़ा ले"],
        "kn": ["ಜಪ್ತಿ"],
        "ta": ["பறிமுதல்"],
        "te": ["జప్తు"],
        "mr": ["जप्त"],
    }},

    # --- Medium risk, every document ---
    {"id": "penalty", "level": "Medium", "types": None, "phrases": {
        "en": ["penalty", "liquidated damages"],
        "hi": ["जुर्माना", "दंड"],
        "kn": ["ದಂಡ"],
        "ta": ["அபராதம்"],
        "te": ["జరిమానా"],
        "mr": ["दंड"],
    }},
    {"id": "liable_for_damages", "level": "Medium", "types": None, "phrases": {
        "en": ["liable for damages", "liable for all losses"],
        "hi": ["हर्जाने के लिए उत्तरदायी"],
        "kn": ["ನಷ್ಟಕ್ಕೆ ಹೊಣೆ"],
        "ta": ["சேதங்களுக்கு பொறுப்பு"],
        "te": ["నష్టాలకు బాధ్యత"],
        "mr": ["नुकसानीस जबाबदार"],
    }},
    {"id": "breach", "level": "Medium", "types": None, "phrases": {
        "en": ["breach"],
        "hi": ["उल्लंघन"],
        "kn": ["ಉಲ್ಲಂಘನೆ"],
        "ta": ["மீறல்"],
        "te": ["ఉల్లంఘన"],
        "mr": ["उल्लंघन"],
    }},
    {"id": "auto_renewal", "level": "Medium", "types": None, "phrases": {
        "en": ["automatically renew", "auto-renew", "automatic renewal"],
        "hi": ["स्वतः नवीनीकरण", "स्वचालित रूप से नवीनीकृत"],
        "kn": ["ಸ್ವಯಂಚಾಲಿತವಾಗಿ ನವೀಕರಿಸ"],
        "ta": ["தானாக புதுப்பிக்க"],
        "te": ["స్వయంచాలకంగా పునరుద్ధరి"],
        "mr": ["आपोआप नूतनीकरण"],
    }},
    {"id": "non_refundable", "level": "Medium", "types": None, "phrases": {
        "en": ["non-refundable", "non refundable"],
        "hi": ["अप्रतिदेय", "वापस नहीं किया जाएगा", "वापस नहीं की जाएगी"],
        "kn": ["ಮರುಪಾವತಿಸಲಾಗುವುದಿಲ್ಲ"],
        "ta": ["திருப்பித் தரப்படாது"],
        "te": ["తిరిగి చెల్లించబడదు"],
        "mr": ["परत केली जाणार नाही", "परत मिळणार नाही"],
    }},
    {"id": "unilateral_change", "level": "Medium", "types": None, "phrases": {
        "en": ["may change these terms", "may amend this agreement at any time",
               "may modify this agreement at any time"],
        "hi": ["किसी भी समय बदल"],
        "kn": ["ಯಾವುದೇ ಸಮಯದಲ್ಲಿ ಬದಲಾಯಿಸ"],
        "ta": ["எந்த நேரத்திலும் மாற்ற"],
        "te": ["ఎప్పుడైనా మార్చ"],
        "mr": ["कधीही बदल"],
    }},
    {"id": "compensation", "level": "Medium", "types": None, "phrases": {
        "en": ["compensation"],
        "hi": ["मुआवजा", "मुआवज़ा"],
        "kn": ["ಪರಿಹಾರ"],
        "ta": ["இழப்பீடு"],
        "te": ["పరిహారం"],
        "mr": ["भरपाई"],
    }},

    # --- Medium risk, specific document types ---
    {"id": "rent_increase", "level": "Medium", "types": ["rent"], "phrases": {
        "en": ["rent may be increased", "increase the rent", "revise the rent"],
        "hi": ["किराया बढ़ा"],
        "kn": ["ಬಾಡಿಗೆ ಹೆಚ್ಚಿಸ"],
        "ta": ["வாடகையை உயர்த்"],
        "te": ["అద్దె పెంచ"],
        "mr": ["भाडे वाढव"],
    }},
    {"id": "lock_in", "level": "Medium", "types": ["rent", "employment"], "phrases": {
        "en": ["lock-in period", "lock in period"],
        "hi": ["लॉक-इन अवधि", "लॉक इन अवधि"],
        "kn": ["ಲಾಕ್-ಇನ್ ಅವಧಿ", "ಲಾಕ್ ಇನ್ ಅವಧಿ"],
        "ta": ["லாக்-இன் காலம்"],
        "te": ["లాక్-ఇన్ వ్యవధి"],
        "mr": ["लॉक-इन कालावधी"],
    }},
    {"id": "entry_any_time", "level": "Medium", "types": ["rent"], "phrases": {
        "en": ["enter the premises at any time"],
        "hi": ["किसी भी समय परिसर में प्रवेश"],
        "kn": ["ಯಾವುದೇ ಸಮಯದಲ್ಲಿ ಆವರಣವನ್ನು ಪ್ರವೇಶಿಸ"],
        "ta": ["எந்த நேரத்திலும் வளாகத்திற்குள் நுழை"],
        "te": ["ఎప్పుడైనా ప్రాంగణంలోకి ప్రవేశ"],
        "mr": ["कधीही जागेत प्रवेश"],
    }},
    {"id": "unpaid_overtime", "level": "Medium", "types": ["employment"], "phrases": {
        "en": ["without additional compensation", "without overtime"],
        "hi": ["बिना अतिरिक्त पारिश्रमिक", "बिना ओवरटाइम"],
        "kn": ["ಹೆಚ್ಚುವರಿ ಸಂಭಾವನೆ ಇಲ್ಲದೆ"],
        "ta": ["கூடுதல் ஊதியம் இல்லாமல்"],
        "te": ["అదనపు వేతనం లేకుండా"],
        "mr": ["अतिरिक्त मोबदल्याशिवाय"],
    }},
    {"id": "perpetual_obligation", "level": "Medium", "types": ["nda"], "phrases": {
        "en": ["in perpetuity", "perpetual", "indefinitely"],
        "hi": ["सदा के लिए", "अनिश्चित काल"],
        "kn": ["ಶಾಶ್ವತವಾಗಿ", "ಅನಿರ್ದಿಷ್ಟ ಅವಧಿ"],
        "ta": ["நிரந்தரமாக", "காலவரையின்றி"],
        "te": ["శాశ్వతంగా", "నిరవధికంగా"],
        "mr": ["कायमस्वरूपी", "अनिश्चित काळ"],
    }},
    {"id": "compound_interest", "level": "Medium", "types": ["loan"], "phrases": {
        "en": ["compound interest", "compounded monthly", "compounded daily"],
        "hi": ["चक्रवृद्धि ब्याज"],
        "kn": ["ಚಕ್ರಬಡ್ಡಿ"],
        "ta": ["கூட்டு வட்டி"],
        "te": ["చక్రవడ్డీ"],
        "mr": ["चक्रवाढ व्याज"],
    }},
    {"id": "prepayment_charge", "level": "Medium", "types": ["loan"], "phrases": {
        "en": ["prepayment penalty", "prepayment charge", "foreclosure charge"],
        "hi": ["पूर्व भुगतान शुल्क", "फोरक्लोज़र शुल्क"],
        "kn": ["ಮುಂಗಡ ಪಾವತಿ ಶುಲ್ಕ"],
        "ta": ["முன்கூட்டியே செலுத்தும் கட்டணம்"],
        "te": ["ముందస్తు చెల్లింపు ఛార్జీ"],
        "mr": ["मुदतपूर्व परतफेड शुल्क"],
    }},
]


# ---------------------------------------------------------------------------
# Document types and the words that suggest them
# ---------------------------------------------------------------------------
DOCUMENT_TYPES = ("general", "rent", "employment", "nda", "loan")

DOCUMENT_TYPE_KEYWORDS = {
    "rent": {
        "en": ["landlord", "tenant", "lease", "rent", "premises", "lessor", "lessee"],
        "hi": ["मकान मालिक", "किरायेदार", "किराया", "पट्टा", "परिसर"],
        "kn": ["ಮಾಲೀಕ", "ಬಾಡಿಗೆದಾರ", "ಬಾಡಿಗೆ", "ಆವರಣ"],
        "ta": ["வீட்டு உரிமையாளர்", "குத்தகைதாரர்", "வாடகை", "குடியிருப்பவர்"],
        "te": ["యజమాని", "అద్దెదారు", "అద్దె", "లీజు"],
        "mr": ["घरमालक", "भाडेकरू", "भाडे", "भाडेपट्टा"],
    },
    "employment": {
        "en": ["employee", "employer", "employment", "salary", "probation"],
        "hi": ["कर्मचारी", "नियोक्ता", "रोजगार", "रोज़गार", "नौकरी", "परिवीक्षा"],
        "kn": ["ಉದ್ಯೋಗಿ", "ಉದ್ಯೋಗದಾತ", "ಉದ್ಯೋಗ", "ಪ್ರೊಬೇಷನ್"],
        "ta": ["ஊழியர்", "பணியாளர்", "வேலை", "முதலாளி"],
        "te": ["ఉద్యోగి", "ఉద్యోగం", "ప్రొబేషన్"],
        "mr": ["कर्मचारी", "नियोक्ता", "नोकरी", "रोजगार"],
    },
    "nda": {
        "en": ["non-disclosure", "confidential information", "disclosing party",
               "receiving party"],
        "hi": ["गैर-प्रकटीकरण", "गोपनीय जानकारी", "प्रकट करने वाला पक्ष",
               "प्राप्त करने वाला पक्ष"],
        "kn": ["ಗೌಪ್ಯ ಮಾಹಿತಿ", "ಬಹಿರಂಗಪಡಿಸುವ ಪಕ್ಷ", "ಸ್ವೀಕರಿಸುವ ಪಕ್ಷ"],
        "ta": ["ரகசிய தகவல்", "வெளிப்படுத்தும் தரப்பு", "பெறும் தரப்பு"],
        "te": ["గోప్య సమాచారం", "బహిర్గతం చేసే పక్షం", "స్వీకరించే పక్షం"],
        "mr": ["गोपनीय माहिती", "उघड करणारा पक्ष", "प्राप्त करणारा पक्ष"],
    },
    "loan": {
        "en": ["borrower", "lender", "loan", "interest rate", "emi", "repayment"],
        "hi": ["उधारकर्ता", "ऋणदाता", "ऋण", "कर्ज", "क़र्ज़", "ब्याज", "किस्त"],
        "kn": ["ಸಾಲಗಾರ", "ಸಾಲದಾತ", "ಸಾಲ", "ಬಡ್ಡಿ", "ಕಂತು"],
        "ta": ["கடன்", "வட்டி", "தவணை"],
        "te": ["రుణగ్రహీత", "రుణదాత", "రుణం", "అప్పు", "వడ్డీ", "వాయిదా"],
        "mr": ["कर्जदार", "कर्ज", "व्याज", "हप्ता"],
    },
}

# A type is chosen automatically only when its words appear this often.
MIN_TYPE_HITS = 3


def _all_phrases(phrases_by_language):
    """Flatten a {language: [phrases]} mapping, English first."""
    return [
        phrase
        for language in SUPPORTED_LANGUAGES
        for phrase in phrases_by_language.get(language, [])
    ]


def normalize(text):
    """Use one Unicode form so Indian-language keywords always match."""
    return unicodedata.normalize("NFC", text)


# Common words that tell Marathi apart from Hindi (both use Devanagari).
_MARATHI_MARKERS = re.compile(r"(?<!\S)(आहे|आहेत|आणि|करेल|येईल|यांच्या|नाही|किंवा|व)(?!\S)")
_HINDI_MARKERS = re.compile(r"(?<!\S)(है|हैं|और|करेगा|होगा|नहीं|के|की|या)(?!\S)")


def detect_language(text):
    """Guess the main language of a document from the scripts it uses."""
    counts = {
        "devanagari": len(re.findall(r"[\u0900-\u097F]", text)),
        "kn": len(re.findall(r"[\u0C80-\u0CFF]", text)),
        "ta": len(re.findall(r"[\u0B80-\u0BFF]", text)),
        "te": len(re.findall(r"[\u0C00-\u0C7F]", text)),
        "en": len(re.findall(r"[A-Za-z]", text)),
    }
    language, count = max(counts.items(), key=lambda item: item[1])
    if not count:
        return "en"
    if language == "devanagari":
        marathi = len(_MARATHI_MARKERS.findall(text))
        hindi = len(_HINDI_MARKERS.findall(text))
        return "mr" if marathi > hindi else "hi"
    return language


def _count_hits(text_lower, phrases_by_language):
    hits = 0
    for language, phrases in phrases_by_language.items():
        for phrase in phrases:
            if language == "en":
                hits += len(re.findall(rf"\b{re.escape(phrase)}\b", text_lower))
            else:
                hits += text_lower.count(phrase)
    return hits


def detect_document_type(text):
    """Guess whether a document is a rent, employment, NDA or loan agreement."""
    text_lower = normalize(text).lower()
    scores = {
        doc_type: _count_hits(text_lower, keywords)
        for doc_type, keywords in DOCUMENT_TYPE_KEYWORDS.items()
    }
    doc_type, hits = max(scores.items(), key=lambda item: item[1])
    return doc_type if hits >= MIN_TYPE_HITS else "general"


def split_into_segments(text):
    """Split document into meaningful sentences or paragraphs."""
    # Hindi and Marathi sentences end with a danda (।), so split on it too.
    segments = re.split(r'(?<=[.!?])\s+|(?<=[।॥])\s*|\n+', normalize(text))

    return [
        segment.strip()
        for segment in segments
        if len(segment.strip()) > 25
    ]


def identify_category(text):
    """Identify the most relevant legal clause category."""
    text_lower = normalize(text).lower()

    for category, keywords in CLAUSE_KEYWORDS.items():
        if any(keyword in text_lower for keyword in _all_phrases(keywords)):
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


def _rules_for(doc_type):
    return [
        rule for rule in RISK_RULES
        if rule["types"] is None or doc_type in rule["types"]
    ]


def analyze_risk(segment, doc_type="general"):
    """
    Analyze a segment for potential risk indicators.
    Returns risk level, score, the rule that matched, explanation and recommendation.
    """
    text_lower = normalize(segment).lower()
    rules = _rules_for(doc_type)

    for level, score in (("High", HIGH_SCORE), ("Medium", MEDIUM_SCORE)):
        for rule in rules:
            if rule["level"] != level:
                continue
            for phrase in _all_phrases(rule["phrases"]):
                if phrase in text_lower:
                    if level == "High":
                        reason = (
                            f'The phrase "{phrase}" may create a significant '
                            "obligation or imbalance for one of the parties."
                        )
                    else:
                        reason = (
                            f'The phrase "{phrase}" may require careful review '
                            "because it can create contractual obligations or consequences."
                        )
                    return {
                        "risk_level": level,
                        "risk_score": score,
                        "rule": rule["id"],
                        "trigger": phrase,
                        "reason": reason,
                        "recommendation": get_recommendation(level),
                    }

    return {
        "risk_level": "Low",
        "risk_score": 0,
        "rule": None,
        "trigger": None,
        "reason": "No major predefined risk indicator was detected in this segment.",
        "recommendation": get_recommendation("Low"),
    }


def combine_scores(scores):
    """
    Combine clause scores into one 0-100 document score.

    Each risky clause takes away part of the remaining "safety": one High clause
    gives 30, two give 51, four give 76. The score grows with every risk but
    only reaches 100 when there are very many of them.
    """
    safety = math.prod(1 - score / 100 for score in scores)
    return round(100 * (1 - safety))


def overall_level(score):
    if score >= 60:
        return "High"
    if score >= 25:
        return "Medium"
    return "Low"


def analyze_document(text, doc_type=None):
    """Main LexGuard AI document analysis function."""

    text = normalize(text)
    language = detect_language(text)
    detected_type = detect_document_type(text)
    if doc_type not in DOCUMENT_TYPES:
        doc_type = detected_type

    results = []
    for segment in split_into_segments(text):
        category = identify_category(segment)
        risk = analyze_risk(segment, doc_type)

        # Keep relevant legal or risk-related segments
        if category != "General" or risk["risk_score"] > 0:
            results.append({
                "clause": segment,
                "category": category,
                "risk_level": risk["risk_level"],
                "risk_score": risk["risk_score"],
                "rule": risk["rule"],
                "trigger": risk["trigger"],
                "reason": risk["reason"],
                "recommendation": risk["recommendation"],
                "suggestion": suggest_rewrite(risk["rule"], language),
            })

    overall_score = combine_scores(r["risk_score"] for r in results)

    return {
        "language": language,
        "document_type": doc_type,
        "detected_document_type": detected_type,
        "overall_risk_score": overall_score,
        "overall_risk_level": overall_level(overall_score),
        "clauses_analyzed": len(results),
        "analysis_results": results,
    }
