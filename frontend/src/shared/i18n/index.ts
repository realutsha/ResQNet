import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import bnTranslations from "../../locales/bn.json";
import enTranslations from "../../locales/en.json";

const STORAGE_KEY = "resqnet_language";
const savedLanguage = localStorage.getItem(STORAGE_KEY) || "bn";

i18n.use(initReactI18next).init({
  resources: {
    bn: { translation: bnTranslations },
    en: { translation: enTranslations },
  },
  lng: savedLanguage,
  fallbackLng: "bn",
  interpolation: {
    escapeValue: false,
  },
});

i18n.on("languageChanged", (lng) => {
  localStorage.setItem(STORAGE_KEY, lng);
  document.documentElement.lang = lng;
});

/**
 * Convert Latin digits to Bengali digits when locale is 'bn'.
 */
export function toBanglaDigits(num: number | string, locale: string = i18n.language): string {
  const str = String(num);
  if (locale !== "bn") {
    return str;
  }
  const banglaDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return str.replace(/[0-9]/g, (w) => banglaDigits[+w]);
}

export default i18n;
