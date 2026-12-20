import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_LANGUAGE, LANGUAGES, translations } from "./translations";
import { LanguageContext } from "./useLanguage";

const STORAGE_KEY = "lexguard-language";

function initialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && translations[saved]) return saved;
  } catch {
    // Storage can be blocked (private mode); fall back to the browser language.
  }
  const preferred = (navigator.languages || [navigator.language || ""])
    .map((code) => code.toLowerCase().split("-")[0])
    .find((code) => translations[code]);
  return preferred || DEFAULT_LANGUAGE;
}

function lookup(dictionary, key) {
  return key.split(".").reduce((value, part) => (value == null ? value : value[part]), dictionary);
}

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore: the choice simply won't be remembered.
    }
  }, [language]);

  // t("key.path", { count: 2 }) returns the text in the current language,
  // falling back to English. Objects with "one"/"other" pick a plural form.
  const t = useCallback(
    (key, vars = {}) => {
      let value = lookup(translations[language], key);
      if (value == null) value = lookup(translations[DEFAULT_LANGUAGE], key);
      if (value == null) return key;
      if (typeof value === "object" && !Array.isArray(value) && "other" in value) {
        value = vars.count === 1 && value.one ? value.one : value.other;
      }
      return typeof value === "string" ? fill(value, vars) : value;
    },
    [language]
  );

  const context = useMemo(
    () => ({ language, setLanguage, t, locale: LANGUAGES[language].locale }),
    [language, t]
  );

  return <LanguageContext.Provider value={context}>{children}</LanguageContext.Provider>;
}

