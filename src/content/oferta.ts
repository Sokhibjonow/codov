// The public offer (oferta), task 11 of the landing spec. Paste the text between the backticks: Uzbek in `uz`,
// Russian in `ru`. While a language is empty, its page (/oferta, /ru/oferta) answers 404 and nothing links to it.
//
// How the text is laid out:
//   - a blank line starts a new paragraph;
//   - a line starting with "# " is the page title (optional, otherwise «Ommaviy oferta» / «Публичная оферта»);
//   - a line starting with "## " is a section heading (e.g. "## 1. Umumiy qoidalar");
//   - lines starting with "- " are a list.
// One thing to replace in the text: the backtick character ` (use ' instead).
//
// After the text is in: set OFERTA_UPDATED, then add the links (footer, the trial form) and the sitemap entry —
// see docs/operations.md, «Public offer».

/** Shown under the title, e.g. "2027-01-15". */
export const OFERTA_UPDATED = "";

export const OFERTA_TEXT = {
  uz: String.raw`
`,
  ru: String.raw`
`,
};
