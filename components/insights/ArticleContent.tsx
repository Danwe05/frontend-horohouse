'use client';


// Lightweight client-side renderer without importing full TipTap editor bundle.

type TiptapNode = {
  type: string;
  attrs?: Record<string, any>;
  content?: TiptapNode[];
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, any> }>;
};

/** Text safe inside an HTML attribute */
const attr = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Only web, mail and in-page links: a "javascript:" link would run code when clicked */
const safeUrl = (v: unknown) => {
  const s = String(v ?? '').trim();
  return /^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(s) ? attr(s) : '#';
};

function renderMarks(text: string, marks: TiptapNode['marks'] = []): string {
  return marks.reduce((acc, mark) => {
    switch (mark.type) {
      case 'bold':
        return `<strong>${acc}</strong>`;
      case 'italic':
        return `<em>${acc}</em>`;
      case 'underline':
        return `<u>${acc}</u>`;
      case 'strike':
        return `<s>${acc}</s>`;
      case 'code':
        return `<code>${acc}</code>`;
      case 'link':
        return `<a href="${safeUrl(mark.attrs?.href)}" target="${mark.attrs?.target === '_self' ? '_self' : '_blank'}" rel="noopener noreferrer" class="text-ink underline underline-offset-2 hover:no-underline">${acc}</a>`;
      default:
        return acc;
    }
  }, text);
}

function renderNode(node: TiptapNode): string {
  if (node.type === 'text') {
    const escaped = (node.text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return renderMarks(escaped, node.marks);
  }

  const children = (node.content ?? []).map(renderNode).join('');

  switch (node.type) {
    case 'doc':
      return children;
    case 'paragraph':
      return `<p class="mb-5 text-[17px] leading-[1.75] text-ink">${children || '&nbsp;'}</p>`;
    case 'heading': {
      const level = [1, 2, 3, 4].includes(Number(node.attrs?.level)) ? Number(node.attrs?.level) : 2;
      const id = `heading-${children.replace(/<[^>]+>/g, '').toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')}`;
      const sizeClass = level === 1 ? 'text-3xl mt-10 mb-4' : level === 2 ? 'text-2xl mt-8 mb-3' : 'text-xl mt-6 mb-2';
      return `<h${level} id="${id}" class="${sizeClass} font-semibold tracking-tight text-ink scroll-mt-24">${children}</h${level}>`;
    }
    case 'blockquote':
      return `<blockquote class="border-l-4 border-ink pl-5 py-1 my-6 text-ink italic">${children}</blockquote>`;
    case 'bulletList':
      return `<ul class="list-disc pl-6 mb-5 space-y-1.5 text-ink">${children}</ul>`;
    case 'orderedList':
      return `<ol class="list-decimal pl-6 mb-5 space-y-1.5 text-ink">${children}</ol>`;
    case 'listItem':
      return `<li class="leading-[1.7]">${children}</li>`;
    case 'codeBlock':
      return `<pre class="bg-surface-alt text-ink rounded-2xl p-5 mb-6 overflow-x-auto text-[13px] leading-relaxed font-mono"><code>${children}</code></pre>`;
    case 'image': {
      const src = node.attrs?.src ?? '';
      const alt = node.attrs?.alt ?? '';
      const caption = node.attrs?.title ?? '';
      return `<figure class="my-8"><img src="${safeUrl(src)}" alt="${attr(alt)}" class="w-full rounded-[24px] object-cover" />${caption ? `<figcaption class="text-center text-[13px] text-ink-muted mt-3">${attr(caption)}</figcaption>` : ''}</figure>`;
    }
    case 'horizontalRule':
      return `<hr class="my-8 border-line" />`;
    case 'hardBreak':
      return `<br />`;
    default:
      return children;
  }
}

function tiptapToHtml(doc: Record<string, any>): string {
  try {
    return renderNode(doc as TiptapNode);
  } catch {
    return '<p>Content could not be rendered.</p>';
  }
}


interface ArticleContentProps {
  content: Record<string, any>;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ArticleContent({ content }: ArticleContentProps) {
  const html = tiptapToHtml(content);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
