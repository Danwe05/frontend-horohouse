// An article's text is stored as a tree (the Tiptap format). The editor works on HTML: these two
// turn one into the other.

interface Node_ { type: string; attrs?: Record<string, any>; content?: Node_[]; text?: string; marks?: { type: string; attrs?: Record<string, any> }[] }

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Only web, mail, phone and in-site addresses: never a "javascript:" one */
export const safeLink = (v: unknown): string | null => { const s = String(v ?? '').trim(); return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) ? s : null; };
const level = (v: unknown) => ([1, 2, 3, 4].includes(Number(v)) ? Number(v) : 2);

const WRAP: Record<string, string> = { bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' };
const BLOCK: Record<string, string> = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote', codeBlock: 'pre' };

// People can send in articles: nothing from the tree is written into the HTML as it is
export function articleToHtml(doc: any): string {
  const show = (n: Node_): string => {
    if (n.type === 'text') {
      return (n.marks ?? []).reduce((t, m) => {
        if (m.type === 'link') { const href = safeLink(m.attrs?.href); return href ? `<a href="${esc(href)}">${t}</a>` : t; }
        const tag = WRAP[m.type];
        return tag ? `<${tag}>${t}</${tag}>` : t;
      }, esc(n.text));
    }
    if (n.type === 'horizontalRule') return '<hr>';
    if (n.type === 'hardBreak') return '<br>';
    if (n.type === 'image') { const src = safeLink(n.attrs?.src); return src ? `<img src="${esc(src)}" alt="${esc(n.attrs?.alt)}" title="${esc(n.attrs?.title)}">` : ''; }
    const inside = (n.content ?? []).map(show).join('');
    const tag = n.type === 'heading' ? `h${level(n.attrs?.level)}` : BLOCK[n.type];
    return tag ? `<${tag}>${inside}</${tag}>` : inside;
  };
  return Array.isArray(doc?.content) ? doc.content.map(show).join('') : '';
}

const MARKS: Record<string, string> = { b: 'bold', strong: 'bold', i: 'italic', em: 'italic', u: 'underline', s: 'strike', strike: 'strike', del: 'strike', code: 'code' };
const isInline = (n: Node_) => n.type === 'text' || n.type === 'hardBreak';
const isBlank = (n: Node_) => n.type === 'hardBreak' || (n.type === 'text' && !n.text?.trim());

/** Loose text between blocks goes into paragraphs of its own; empty lines are dropped */
function inBlocks(list: Node_[]): Node_[] {
  const out: Node_[] = [];
  let line: Node_[] = [];
  const close = () => { if (line.some((n) => !isBlank(n))) out.push({ type: 'paragraph', content: line }); line = []; };
  list.forEach((n) => { if (isInline(n)) line.push(n); else { close(); out.push(n); } });
  close();
  return out;
}

export function htmlToArticle(html: string): { type: 'doc'; content: Node_[] } {
  const read = (node: ChildNode, marks: NonNullable<Node_['marks']>): Node_[] => {
    if (node.nodeType === 3) { const text = node.textContent; return text && text !== '\n' ? [{ type: 'text', text, ...(marks.length && { marks }) }] : []; }
    if (node.nodeType !== 1) return [];
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inside = (m = marks) => Array.from(el.childNodes).flatMap((c) => read(c, m));
    if (['script', 'style', 'meta', 'title', 'iframe', 'button', 'svg'].includes(tag)) return [];
    if (MARKS[tag]) {
      // Google Docs wraps everything it copies in a <b> that isn't bold
      const plain = tag === 'b' && /^(normal|400)$/.test(el.style.fontWeight);
      return inside(plain || marks.some((m) => m.type === MARKS[tag]) ? marks : [...marks, { type: MARKS[tag] }]);
    }
    if (tag === 'span') {
      const more = [...(Number(el.style.fontWeight) >= 700 || el.style.fontWeight === 'bold' ? ['bold'] : []), ...(el.style.fontStyle === 'italic' ? ['italic'] : [])].filter((t) => !marks.some((m) => m.type === t));
      return inside([...marks, ...more.map((type) => ({ type }))]);
    }
    if (tag === 'a') {
      const href = safeLink(el.getAttribute('href'));
      // Our own pages open in the same tab
      return inside(href ? [...marks, { type: 'link', attrs: { href, target: /^[/#]/.test(href) ? '_self' : '_blank' } }] : marks);
    }
    if (tag === 'br') return [{ type: 'hardBreak' }];
    if (tag === 'hr') return [{ type: 'horizontalRule' }];
    if (tag === 'img') { const src = safeLink(el.getAttribute('src')); return src ? [{ type: 'image', attrs: { src, alt: el.getAttribute('alt') ?? '', ...(el.getAttribute('title') && { title: el.getAttribute('title') }) } }] : []; }
    const kids = inside();
    if (/^h[1-6]$/.test(tag)) { const text = kids.filter(isInline); return text.some((n) => !isBlank(n)) ? [{ type: 'heading', attrs: { level: Math.min(4, Number(tag[1])) }, content: text }] : []; }
    if (tag === 'ul' || tag === 'ol') { const items = kids.filter((n) => n.type === 'listItem'); return items.length ? [{ type: tag === 'ul' ? 'bulletList' : 'orderedList', content: items }] : []; }
    if (tag === 'li') return kids.some((n) => !isBlank(n)) ? [{ type: 'listItem', content: kids }] : [];
    if (tag === 'blockquote') return kids.some((n) => !isBlank(n)) ? [{ type: 'blockquote', content: kids }] : [];
    if (tag === 'pre') return kids.length ? [{ type: 'codeBlock', content: kids }] : [];
    // <p>, and the <div> some browsers make for a new line
    if (tag === 'p' || tag === 'div') return inBlocks(kids);
    return kids;
  };
  // Parsed apart from the page, so nothing pasted can run
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  return { type: 'doc', content: inBlocks(Array.from(body.childNodes).flatMap((n) => read(n, []))) };
}
