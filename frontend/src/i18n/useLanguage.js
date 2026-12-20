import { createContext, useContext } from "react";

export const LanguageContext = createContext(null);

// Current language, a setter, the locale for dates/numbers, and t() for text.
export function useLanguage() {
  return useContext(LanguageContext);
}
