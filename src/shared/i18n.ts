import enMessages from '../../public/_locales/en/messages.json';

type I18nApi = { getMessage(key: string, substitutions?: string | string[]): string };
type MessageMap = Record<string, { message: string }>;

function api(): I18nApi | undefined {
  const g = globalThis as { browser?: { i18n?: I18nApi }; chrome?: { i18n?: I18nApi } };
  return g.browser?.i18n ?? g.chrome?.i18n;
}

function applySubs(message: string, substitutions?: string | string[]): string {
  if (substitutions === undefined) return message;
  const values = Array.isArray(substitutions) ? substitutions : [substitutions];
  return values.reduce((out, value, index) => out.replaceAll(`$${index + 1}`, value), message);
}

export function t(key: string, substitutions?: string | string[]): string {
  const localized = api()?.getMessage(key, substitutions);
  if (localized) return localized;
  const fallback = (enMessages as MessageMap)[key]?.message;
  return fallback ? applySubs(fallback, substitutions) : key;
}
