export function languageTag(value: string): string {
  const tag = value.trim();
  switch (tag.toLowerCase()) {
    case 'english': return 'en';
    case 'amharic': return 'am';
    case 'arabic': return 'ar';
  }
  try {
    return Intl.getCanonicalLocales(tag)[0] ?? '';
  } catch {
    return '';
  }
}
