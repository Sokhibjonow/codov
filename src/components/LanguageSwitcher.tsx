import { setLocale } from "@/i18n/actions";
import { locales, type Locale } from "@/i18n/config";

type Props = {
  current: Locale;
  label: string;
  /** `publicPage`: on the public site switching also moves to that language's address (/ or /ru) */
  publicPage?: boolean;
  /** The same page in each language, e.g. { uz: "/kids", ru: "/ru/kids" } */
  paths?: Record<Locale, string>;
  /** Public site: neutral active language and finger-sized buttons */
  quiet?: boolean;
};

export function LanguageSwitcher({ current, label, publicPage = false, paths, quiet = false }: Props) {
  return (
    <form action={setLocale} className="inline-flex rounded-lg border border-border bg-surface p-0.5" aria-label={label}>
      {(publicPage || paths) && <input type="hidden" name="public" value="1" />}
      {paths && locales.map((locale) => <input key={locale} type="hidden" name={`path_${locale}`} value={paths[locale]} />)}
      {locales.map((locale) => (
        <button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          aria-pressed={locale === current}
          className={`rounded-md text-xs font-bold uppercase transition-colors ${quiet ? "min-h-10 min-w-10 px-2.5" : "px-2.5 py-1"} ${
            locale === current
              ? quiet
                ? "bg-foreground/10 text-foreground"
                : "bg-primary text-on-color"
              : quiet
                ? "text-muted hover:text-foreground"
                : "text-muted hover:bg-primary-soft hover:text-primary"
          }`}
        >
          {locale}
        </button>
      ))}
    </form>
  );
}
