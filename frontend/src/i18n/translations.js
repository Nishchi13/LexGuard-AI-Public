// Interface text for every supported language, one file per language in ./locales.
// To add a language: add it to LANGUAGES, copy locales/en.js and translate it,
// and add its keywords to backend/analyzer.py so documents in it are analyzed too.
import en from "./locales/en";
import hi from "./locales/hi";
import kn from "./locales/kn";
import mr from "./locales/mr";
import ta from "./locales/ta";
import te from "./locales/te";

export const DEFAULT_LANGUAGE = "en";

export const LANGUAGES = {
  en: { nativeName: "English", locale: "en-IN" },
  hi: { nativeName: "हिन्दी", locale: "hi-IN" },
  kn: { nativeName: "ಕನ್ನಡ", locale: "kn-IN" },
  ta: { nativeName: "தமிழ்", locale: "ta-IN" },
  te: { nativeName: "తెలుగు", locale: "te-IN" },
  mr: { nativeName: "मराठी", locale: "mr-IN" },
};

export const translations = { en, hi, kn, ta, te, mr };
