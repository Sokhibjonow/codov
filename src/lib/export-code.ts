import type { CodeFiles } from "./preview";
import { createZip, type ZipEntry } from "./zip";

// The student's work as a real project folder: index.html that links style.css and script.js,
// so it opens on their own computer just by double-clicking index.html.

/** "Loyiha: kafe cheki" → "loyiha-kafe-cheki" (safe for file names on every system). */
export function fileSlug(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[‘’ʻʼ'`]/g, "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9Ѐ-ӿ]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "codov";
}

// On the platform relative paths ("foto.png", "api/users.json") resolve to the shared /media/
// folder. On the student's computer those files are not there, so they point to the site instead.
// (style.css and script.js stay local: they are in the folder)
const RELATIVE = String.raw`(?![a-z][a-z0-9+.-]*:|//|/|#|\$\{|(?:\./)?(?:style\.css|script\.js)["'])`;

function absolutize(code: CodeFiles, mediaUrl: string): CodeFiles {
  const cssUrls = (css: string) =>
    css.replace(new RegExp(String.raw`url\(\s*(["']?)${RELATIVE}`, "gi"), (_, quote: string) => `url(${quote}${mediaUrl}`);
  const html = code.html
    .replace(new RegExp(String.raw`(\s(?:src|poster)\s*=\s*)(["'])${RELATIVE}`, "gi"), (_, attr: string, quote: string) => `${attr}${quote}${mediaUrl}`)
    .replace(/<style[\s\S]*?<\/style>|\sstyle\s*=\s*"[^"]*"/gi, cssUrls);
  const js = code.js.replace(
    new RegExp(String.raw`(\bfetch\(\s*)(["'\x60])${RELATIVE}`, "g"),
    (_, call: string, quote: string) => `${call}${quote}${mediaUrl}`,
  );
  return { html, css: cssUrls(code.css), js };
}

/** index.html with the two files linked: the student's full document if they wrote one, otherwise a fresh one around their markup. */
function indexHtml(html: string, title: string) {
  const link = '<link rel="stylesheet" href="style.css">';
  const script = '<script src="script.js"></script>';

  if (/<html[\s>]/i.test(html)) {
    let page = html;
    // The student may have linked the files already
    if (!/href\s*=\s*["'](?:\.\/)?style\.css["']/i.test(page))
      page = /<\/head>/i.test(page)
        ? page.replace(/<\/head>/i, `\n  ${link}\n</head>`)
        : page.replace(/<html[^>]*>/i, (tag) => `${tag}\n<head>\n  ${link}\n</head>`);
    if (!/src\s*=\s*["'](?:\.\/)?script\.js["']/i.test(page))
      page = /<\/body>/i.test(page) ? page.replace(/<\/body>(?![\s\S]*<\/body>)/i, `  ${script}\n</body>`) : `${page}\n${script}\n`;
    return page;
  }

  const safeTitle = title.replace(/[<>&]/g, "");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  ${link}
</head>
<body>
${html.trim()}

  ${script}
</body>
</html>
`;
}

export function codeArchive(code: CodeFiles, title: string, origin: string) {
  const folder = `codov-${fileSlug(title)}`;
  const files = absolutize(code, `${origin}/media/`);
  const entries: ZipEntry[] = [
    { name: `${folder}/index.html`, content: indexHtml(files.html, title) },
    { name: `${folder}/style.css`, content: files.css },
    { name: `${folder}/script.js`, content: files.js },
  ];
  return { fileName: `${folder}.zip`, bytes: createZip(entries) };
}

/** Starts the download in the browser. */
export function downloadCode(code: CodeFiles, title: string) {
  const { fileName, bytes } = codeArchive(code, title, window.location.origin);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
