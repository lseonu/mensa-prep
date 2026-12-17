// A small Markdown renderer for the files in docs/: headings, paragraphs, quotes, nested lists, tables, bold, italics, code and links.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) =>
      /^https?:/.test(href)
        ? `<a href="${href}" target="_blank" rel="noopener">${label}</a>`
        : /^[\w-]+\.md$/.test(href)
          ? `<a href="#" data-doc="${href.replace(/\.md$/, '')}">${label}</a>`
          : label)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])_([^_\s][^_]*)_(?=[\s).,;:]|$)/g, '$1<em>$2</em>');
}

const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function list(lines, start, indent) {
  const ordered = /\d/.test(lines[start].match(LIST)[2]);
  let i = start;
  let html = '';
  while (i < lines.length) {
    const m = lines[i].match(LIST);
    if (!m || m[1].length !== indent) break;
    let item = inline(m[3]);
    i += 1;
    while (i < lines.length) {
      const line = lines[i];
      const sub = line.match(LIST);
      const depth = line.match(/^\s*/)[0].length;
      if (!line.trim()) {
        const after = lines[i + 1] || '';
        if (after.trim() && after.match(/^\s*/)[0].length > indent) { i += 1; continue; }
        break;
      }
      if (depth <= indent) break;
      if (sub) {
        const [inner, next] = list(lines, i, sub[1].length);
        item += inner;
        i = next;
      } else if (line.trim().startsWith('|')) {
        const [inner, next] = table(lines, i);
        item += inner;
        i = next;
      } else {
        item += ` ${inline(line.trim())}`;
        i += 1;
      }
    }
    html += `<li>${item}</li>`;
    while (i < lines.length && !lines[i].trim() && (lines[i + 1] || '').match(LIST)?.[1].length === indent) i += 1;
  }
  const tag = ordered ? 'ol' : 'ul';
  return [`<${tag}>${html}</${tag}>`, i];
}

function table(lines, start) {
  let i = start;
  const rows = [];
  while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i += 1; }
  const [head, sep, ...body] = rows;
  const hasHead = sep && sep.every((c) => /^:?-+:?$/.test(c));
  const label = (k) => (hasHead ? ` data-label="${esc(head[k].replace(/\*/g, ''))}"` : '');
  const tr = (r, tag) => `<tr>${r.map((c, k) => `<${tag}${tag === 'td' ? label(k) : ''}>${inline(c)}</${tag}>`).join('')}</tr>`;
  const html = hasHead
    ? `<thead>${tr(head, 'th')}</thead><tbody>${body.map((r) => tr(r, 'td')).join('')}</tbody>`
    : `<tbody>${rows.map((r) => tr(r, 'td')).join('')}</tbody>`;
  return [`<div class="tablewrap"><table>${html}</table></div>`, i];
}

export function renderMarkdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { html += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`; i += 1; continue; }
    if (line.startsWith('>')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('>')) { quote.push(lines[i].replace(/^>\s?/, '')); i += 1; }
      html += `<blockquote>${inline(quote.join(' '))}</blockquote>`;
      continue;
    }
    if (line.trim().startsWith('|')) { const [t, n] = table(lines, i); html += t; i = n; continue; }
    const l = line.match(LIST);
    if (l) { const [t, n] = list(lines, i, l[1].length); html += t; i = n; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\s*\|)/.test(lines[i]) && !lines[i].match(LIST)) { para.push(lines[i].trim()); i += 1; }
    html += `<p>${inline(para.join(' '))}</p>`;
  }
  return html;
}
