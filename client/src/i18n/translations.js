import en from './en';
import hi from './hi';
import mr from './mr';
import bn from './bn';
import ta from './ta';
import te from './te';

export const LANGUAGES = [
  { code: 'en', label: 'EN', fullName: 'English', englishName: 'English', locale: 'en-IN', speechLang: 'en-IN' },
  { code: 'hi', label: 'हिं', fullName: 'हिंदी', englishName: 'Hindi', locale: 'hi-IN', speechLang: 'hi-IN' },
  { code: 'mr', label: 'मरा', fullName: 'मराठी', englishName: 'Marathi', locale: 'mr-IN', speechLang: 'mr-IN' },
  { code: 'bn', label: 'বাং', fullName: 'বাংলা', englishName: 'Bengali', locale: 'bn-IN', speechLang: 'bn-IN' },
  { code: 'ta', label: 'தமி', fullName: 'தமிழ்', englishName: 'Tamil', locale: 'ta-IN', speechLang: 'ta-IN' },
  { code: 'te', label: 'తెలు', fullName: 'తెలుగు', englishName: 'Telugu', locale: 'te-IN', speechLang: 'te-IN' },
];

export const TRANSLATIONS = { en, hi, mr, bn, ta, te };

export function getLanguageMeta(code) {
  return LANGUAGES.find((item) => item.code === code) || LANGUAGES[0];
}

export function getLocale(code) {
  return getLanguageMeta(code).locale;
}

export function getSpeechLang(code) {
  return getLanguageMeta(code).speechLang;
}

function getByPath(obj, path) {
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

export function t(lang, path, vars = null) {
  const dict = TRANSLATIONS[lang] || en;
  let value = getByPath(dict, path);
  if (value === undefined) value = getByPath(en, path);
  if (typeof value !== 'string') return value ?? path;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_match, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );
}

export function createTranslator(lang) {
  return (path, vars = null) => t(lang, path, vars);
}
