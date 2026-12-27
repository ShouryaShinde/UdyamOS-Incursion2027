import en from './en';
import hi from './hi';
import mr from './mr';

export const LANGUAGES = [
  { code: 'en', label: 'EN', fullName: 'English', locale: 'en-IN', speechLang: 'en-IN' },
  { code: 'hi', label: 'हिं', fullName: 'हिंदी', locale: 'hi-IN', speechLang: 'hi-IN' },
  { code: 'mr', label: 'मरा', fullName: 'मराठी', locale: 'mr-IN', speechLang: 'mr-IN' },
];

export const TRANSLATIONS = { en, hi, mr };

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
