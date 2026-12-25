"use client";

import { Toggle } from '@/components/account/ui';
import { DateTimeInput, Select } from '@/components/ui/controls';
import { Loader } from '@/components/brand/Loader';
import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft, Save, Send, Calendar, Star, X, ChevronDown, AlertCircle, CheckCircle2, Clock,
  Globe, ImageIcon, Tag, User, FileText, Sparkles, Bold, Italic, Underline, List,
  ListOrdered, Quote, Code, Heading1, Heading2, Heading3, AlignLeft, AlignCenter, Undo, Redo,
  Minus, Trash2,
} from '@/components/icons';
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { insightsAdminApi } from "@/lib/insights-api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Author { _id: string; displayName: string; slug: string; avatar?: string; }
interface Category { _id: string; name: string; slug: string; accentColor?: string; }
interface Tag { _id: string; name: string; slug: string; }
interface CoverImage { url: string; publicId: string; width?: number; height?: number; alt?: string; caption?: string; }

interface PostForm {
  title: string;
  excerpt: string;
  content: any;
  author: string;
  category: string;
  tags: string[];
  coverImage: CoverImage | null;
  isFeatured: boolean;
  postType: string;
  lang: 'fr' | 'en';
  status?: string;
  seo: { metaTitle: string; metaDescription: string; ogTitle?: string; ogDescription?: string; ogImage?: string; canonicalUrl?: string; noIndex?: boolean; };
}

function tiptapToHtml(tiptapJson: any): string {
  if (!tiptapJson?.content) return "";
  const esc = (v: any) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const renderNode = (node: any): string => {
    if (node.type === "text") {
      let t = esc(node.text);
      if (node.marks) {
        node.marks.forEach((m: any) => {
          if (m.type === "bold") t = `<strong>${t}</strong>`;
          if (m.type === "italic") t = `<em>${t}</em>`;
          if (m.type === "underline") t = `<u>${t}</u>`;
          if (m.type === "strike") t = `<s>${t}</s>`;
          if (m.type === "code") t = `<code>${t}</code>`;
          if (m.type === "link") t = `<a href="${esc(m.attrs?.href)}">${t}</a>`;
        });
      }
      return t;
    }
    const children = (node.content || []).map(renderNode).join("");
    switch (node.type) {
      case "paragraph": return `<p>${children}</p>`;
      case "heading": return `<h${node.attrs?.level || 2}>${children}</h${node.attrs?.level || 2}>`;
      case "bulletList": return `<ul>${children}</ul>`;
      case "orderedList": return `<ol>${children}</ol>`;
      case "listItem": return `<li>${children}</li>`;
      case "blockquote": return `<blockquote>${children}</blockquote>`;
      case "codeBlock": return `<pre>${children}</pre>`;
      case "horizontalRule": return "<hr />";
      case "hardBreak": return "<br>";
      case "image": return `<img src="${esc(node.attrs?.src)}" alt="${esc(node.attrs?.alt)}">`;
      default: return children;
    }
  };
  return tiptapJson.content.map(renderNode).join("");
}

function serializeToTiptap(html: string): any {
  if (typeof window === "undefined") return { type: "doc", content: [] };
  const div = document.createElement("div");
  div.innerHTML = html.trim();

  function parseNode(node: Node, currentMarks: any[] = []): any {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent;
      if (!text || text === "\n") return null;
      return { type: "text", text, ...(currentMarks.length ? { marks: currentMarks } : {}) };
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      
      let nextMarks = [...currentMarks];
      if (tag === "b" || tag === "strong") nextMarks.push({ type: "bold" });
      if (tag === "i" || tag === "em") nextMarks.push({ type: "italic" });
      if (tag === "u") nextMarks.push({ type: "underline" });
      if (tag === "s" || tag === "strike") nextMarks.push({ type: "strike" });
      if (tag === "code") nextMarks.push({ type: "code" });
      if (tag === "a") {
        // Our own pages open in the same tab
        const href = el.getAttribute("href") || "#";
        nextMarks.push({ type: "link", attrs: { href, target: href.startsWith("/") ? "_self" : "_blank" } });
      }

      const children = Array.from(el.childNodes)
        .map((child) => parseNode(child, nextMarks))
        .filter(Boolean)
        .flat();

      if (["b", "strong", "i", "em", "u", "s", "strike", "code", "a"].includes(tag)) {
        return children;
      }

      switch (tag) {
        case "h1": return { type: "heading", attrs: { level: 1 }, content: children };
        case "h2": return { type: "heading", attrs: { level: 2 }, content: children };
        case "h3": return { type: "heading", attrs: { level: 3 }, content: children };
        case "h4": return { type: "heading", attrs: { level: 4 }, content: children };
        case "p": return { type: "paragraph", content: children.length ? children : undefined };
        case "blockquote": return { type: "blockquote", content: children };
        case "pre": return { type: "codeBlock", content: children };
        case "ul": return { type: "bulletList", content: children };
        case "ol": return { type: "orderedList", content: children };
        case "li": return { type: "listItem", content: children };
        case "hr": return { type: "horizontalRule" };
        case "br": return { type: "hardBreak" };
        case "img": return { type: "image", attrs: { src: el.getAttribute("src"), alt: el.getAttribute("alt") || "" } };
        case "div":
        default:
          return children;
      }
    }
    return null;
  }

  const content = Array.from(div.childNodes).map((n) => parseNode(n, [])).flat().filter(Boolean);
  
  const cleanContent = content.reduce((acc: any[], curr: any) => {
    if (curr.type === "text" || curr.type === "hardBreak") {
      const last = acc[acc.length - 1];
      if (last?.type === "paragraph") last.content.push(curr);
      else acc.push({ type: "paragraph", content: [curr] });
    } else {
      acc.push(curr);
    }
    return acc;
  }, []);

  return { type: "doc", content: cleanContent.length ? cleanContent : [{ type: "paragraph" }] };
}

// ─── Toolbar button ────────────────────────────────────────────────────────────

function ToolbarBtn({
  icon: Icon, title, onClick, active,
}: {
  icon: React.ComponentType<{ className: string }>; title: string; onClick: () => void; active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      className={cn(
        "p-1.5 rounded-lg transition-colors text-sm",
        active
          ? "bg-surface-hover text-ink"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

// ─── Rich text editor ──────────────────────────────────────────────────────────

function RichEditor({
  value, onChange, initialHtml,
}: {
  value: string;
  onChange: (html: string) => void;
  initialHtml?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (editorRef.current && initialHtml && !initializedRef.current) {
      editorRef.current.innerHTML = initialHtml;
      initializedRef.current = true;
    }
  }, [initialHtml]);

  const exec = useCallback((cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }, [onChange]);

  return (
    <div className="border border-border rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-2 border-b border-border bg-muted/30">
        <ToolbarBtn icon={Undo} title="Undo" onClick={() => exec("undo")} />
        <ToolbarBtn icon={Redo} title="Redo" onClick={() => exec("redo")} />
        <div className="w-px h-4 bg-border mx-1" />
        <ToolbarBtn icon={Bold} title="Bold" onClick={() => exec("bold")} />
        <ToolbarBtn icon={Italic} title="Italic" onClick={() => exec("italic")} />
        <ToolbarBtn icon={Underline} title="Underline" onClick={() => exec("underline")} />
        <div className="w-px h-4 bg-border mx-1" />
        <ToolbarBtn icon={Heading1} title="H1" onClick={() => exec("formatBlock", "<h1>")} />
        <ToolbarBtn icon={Heading2} title="H2" onClick={() => exec("formatBlock", "<h2>")} />
        <ToolbarBtn icon={Heading3} title="H3" onClick={() => exec("formatBlock", "<h3>")} />
        <div className="w-px h-4 bg-border mx-1" />
        <ToolbarBtn icon={List} title="Bullet list" onClick={() => exec("insertUnorderedList")} />
        <ToolbarBtn icon={ListOrdered} title="Numbered list" onClick={() => exec("insertOrderedList")} />
        <ToolbarBtn icon={Quote} title="Blockquote" onClick={() => exec("formatBlock", "<blockquote>")} />
        <div className="w-px h-4 bg-border mx-1" />
        <ToolbarBtn icon={AlignLeft} title="Align left" onClick={() => exec("justifyLeft")} />
        <ToolbarBtn icon={AlignCenter} title="Align centre" onClick={() => exec("justifyCenter")} />
        <ToolbarBtn icon={Code} title="Code" onClick={() => exec("formatBlock", "<pre>")} />
        <ToolbarBtn icon={Minus} title="Divider" onClick={() => exec("insertHorizontalRule")} />
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => editorRef.current && onChange(editorRef.current.innerHTML)}
        className={cn(
          "min-h-[360px] p-5 focus:outline-none text-sm leading-relaxed",
          "prose prose-sm max-w-none",
          "[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mb-3",
          "[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2",
          "[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mb-2",
          "[&_blockquote]:border-l-4 [&_blockquote]:border-ink [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground",
          "[&_pre]:bg-muted [&_pre]:rounded-md [&_pre]:p-3 [&_pre]:text-xs",
          "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
        )}
        data-placeholder="Start writing…"
      />
      <style>{`
        [contenteditable]:empty:before {
          content: attr(data-placeholder);
          color: var(--muted-foreground);
          pointer-events: none;
        }
      `}</style>
    </div>
  );
}

function TagChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-hover text-ink text-xs font-medium rounded-full">
      {label}
      <button type="button" onClick={onRemove} className="hover:text-ink">
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}

function Toast({ msg, type }: { msg: string; type: "success" | "error" }) {
  return (
    <div className={cn(
      "fixed bottom-6 right-6 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-float text-sm font-medium z-50 animate-in slide-in-from-bottom-2 fade-in duration-200",
      type === "success" ? "bg-[#EAF6EE] text-[#0B7A37] border border-[#CFE8D6]" : "bg-[#FDF0EE] text-destructive border border-[#F5D3CC]"
    )}>
      {type === "success" ? <CheckCircle2 className="w-4 h-4 text-[#0B7A37]" /> : <AlertCircle className="w-4 h-4 text-destructive" />}
      {msg}
    </div>
  );
}

// ─── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    published: { bg: "bg-[#EAF6EE]", text: "text-[#0B7A37]", label: "Published" },
    draft:     { bg: "bg-[#FFF5E6]",   text: "text-[#B25E02]",   label: "Draft" },
    review:    { bg: "bg-surface-hover",    text: "text-ink",    label: "In Review" },
    scheduled: { bg: "bg-surface-hover",  text: "text-ink",  label: "Scheduled" },
  };
  const s = map[status ?? "draft"] ?? map.draft;
  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold", s.bg, s.text)}>
      {s.label}
    </span>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function EditInsightPage() {
  const router   = useRouter();
  const params   = useParams<{ id: string }>();
  const id       = params.id;
  const { token } = useAuth();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<PostForm>({
    title: "", excerpt: "", content: {}, author: "", category: "",
    tags: [], coverImage: null, isFeatured: false, postType: "article", lang: "en",
    status: "draft", seo: { metaTitle: "", metaDescription: "" },
  });
  const [htmlContent, setHtmlContent] = useState("");
  const [initialHtml, setInitialHtml] = useState("");
  const [authors, setAuthors] = useState<Author[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);
  const [showSeo, setShowSeo] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ── Load post + metadata ──────────────────────────────────────────────────
  useEffect(() => {
    if (!id || !token) return;
    Promise.all([
      insightsAdminApi.getPost(id),
      insightsAdminApi.getAuthors({ limit: 100 }),
      insightsAdminApi.getCategories(),
      insightsAdminApi.getTags({ limit: 200 }),
    ])
      .then(([post, a, c, t]) => {
        setAuthors(a.data ?? []);
        setCategories(c ?? []);
        setAllTags(t.data ?? []);

        const html = tiptapToHtml((post as any).content);
        setInitialHtml(html);
        setHtmlContent(html);

        setForm({
          title:      (post as any).title ?? "",
          excerpt:    (post as any).excerpt ?? "",
          content:    (post as any).content ?? {},
          author:     (post as any).author?._id   ?? (post as any).author   ?? "",
          category:   (post as any).category?._id ?? (post as any).category ?? "",
          tags:       ((post as any).tags ?? []).map((t: any) => t._id ?? t),
          coverImage: (post as any).coverImage ?? null,
          isFeatured: (post as any).isFeatured ?? false,
          postType:   (post as any).postType ?? "article",
          lang:       (post as any).lang === "fr" ? "fr" : "en",
          status:     (post as any).status ?? "draft",
          seo: {
            ...(post as any).seo,
            metaTitle:       (post as any).seo?.metaTitle ?? "",
            metaDescription: (post as any).seo?.metaDescription ?? "",
          },
        });
      })
      .catch(() => showToast("Failed to load article", "error"))
      .finally(() => setLoading(false));
  }, [id, token]);

  const set = (key: keyof PostForm, val: any) =>
    setForm((f) => ({ ...f, [key]: val }));

  // ── Cover upload ──────────────────────────────────────────────────────────
  const handleCoverUpload = async (file: File) => {
    setUploadingCover(true);
    try {
      const img = await insightsAdminApi.uploadCover(file);
      set("coverImage", img);
    } catch {
      showToast("Cover upload failed", "error");
    } finally {
      setUploadingCover(false);
    }
  };

  // ── Tags ──────────────────────────────────────────────────────────────────
  const addTagById = (tid: string) => {
    if (!form.tags.includes(tid)) set("tags", [...form.tags, tid]);
  };
  const removeTagById = (tid: string) =>
    set("tags", form.tags.filter((t) => t !== tid));
  const tagName = (tid: string) =>
    allTags.find((t) => t._id === tid)?.name ?? tid;
  const filteredTagSuggestions = allTags.filter(
    (t) => !form.tags.includes(t._id) && t.name.toLowerCase().includes(tagInput.toLowerCase())
  );

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.title.trim()) return showToast("Title is required", "error");
    setSaving(true);
    try {
      // Only what the API takes: it refuses a save with anything else in it
      const { status: _status, coverImage: c, seo: s, ...rest } = form;
      const payload = {
        ...rest,
        content: serializeToTiptap(htmlContent),
        coverImage: c && { url: c.url, publicId: c.publicId, alt: c.alt, caption: c.caption, width: c.width, height: c.height },
        seo: { metaTitle: s.metaTitle, metaDescription: s.metaDescription, ogTitle: s.ogTitle, ogDescription: s.ogDescription, ogImage: c?.url, canonicalUrl: s.canonicalUrl, noIndex: s.noIndex },
      };
      await insightsAdminApi.updatePost(id, payload);
      showToast("Saved successfully");
    } catch (e: any) {
      showToast(e.message || "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  // ── Publish ───────────────────────────────────────────────────────────────
  const handlePublish = async () => {
    setPublishing(true);
    try {
      await handleSave();
      await insightsAdminApi.publish(id);
      set("status", "published");
      showToast("Published!");
    } catch (e: any) {
      showToast(e.message || "Publish failed", "error");
    } finally {
      setPublishing(false);
    }
  };

  // ── Schedule ──────────────────────────────────────────────────────────────
  const handleSchedule = async () => {
    if (!scheduleDate) return showToast("Pick a date & time", "error");
    setPublishing(true);
    try {
      await insightsAdminApi.schedule(id, scheduleDate);
      set("status", "scheduled");
      showToast("Scheduled!");
      setShowSchedule(false);
    } catch (e: any) {
      showToast(e.message || "Schedule failed", "error");
    } finally {
      setPublishing(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    try {
      await insightsAdminApi.delete(id);
      router.push("/dashboard/insights");
    } catch (e: any) {
      showToast(e.message || "Delete failed", "error");
    }
  };

  const postTypes = [
    { value: "article", label: "Article" },
    { value: "market_report", label: "Market Report" },
    { value: "neighborhood_guide", label: "Neighborhood Guide" },
    { value: "how_to", label: "How-To Guide" },
    { value: "news", label: "News" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader size="large" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border/50">
        <div className="flex items-center justify-between px-6 py-3 max-w-[1240px] mx-auto">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/dashboard/insights")}
              className="p-2 rounded-2xl hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">Edit Article</h1>
                <StatusBadge status={form.status} />
              </div>
              <p className="text-xs text-muted-foreground truncate max-w-xs">{form.title || "Untitled"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Delete */}
            <div className="relative">
              <button
                onClick={() => setShowDelete(!showDelete)}
                className="p-2 rounded-2xl border border-border hover:bg-[#FDF0EE] hover:text-destructive hover:border-[#F5D3CC] transition-colors text-muted-foreground"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              {showDelete && (
                <div className="absolute right-0 top-full mt-2 w-60 bg-popover border border-border rounded-2xl p-4 shadow-float z-50 animate-in fade-in duration-150">
                  <p className="text-sm font-semibold mb-1">Delete article?</p>
                  <p className="text-xs text-muted-foreground mb-3">This action cannot be undone.</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowDelete(false)}
                      className="flex-1 px-3 py-1.5 rounded-full border border-border text-sm hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDelete}
                      className="flex-1 px-3 py-1.5 rounded-full bg-destructive text-white text-sm hover:bg-[#A32C11]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
            >
              {saving ? <Loader className="text-current" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>

            {/* Schedule */}
            <div className="relative">
              <button
                onClick={() => setShowSchedule(!showSchedule)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-sm font-medium hover:bg-muted transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule
              </button>
              {showSchedule && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-popover border border-border rounded-2xl p-4 shadow-float z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  <p className="text-xs font-semibold mb-2">Schedule publish</p>
                  <DateTimeInput
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-2xl border border-border text-sm bg-background focus:outline-none focus:ring-1 focus:ring-ink"
                  />
                  <button
                    onClick={handleSchedule}
                    disabled={publishing}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 px-3 py-1.5 bg-ink text-white rounded-full text-sm font-medium hover:bg-black disabled:opacity-50"
                  >
                    {publishing ? <Loader className="text-current" /> : <Clock className="w-3.5 h-3.5" />}
                    Confirm schedule
                  </button>
                </div>
              )}
            </div>

            {form.status !== "published" && (
              <button
                onClick={handlePublish}
                disabled={publishing}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-ink text-white rounded-full text-sm font-medium hover:bg-black transition-colors disabled:opacity-50"
              >
                {publishing ? <Loader className="text-current" /> : <Send className="w-3.5 h-3.5" />}
                Publish
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="max-w-[1240px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8">

        {/* Left */}
        <div className="space-y-6">
          {/* Cover image */}
          <div
            className={cn(
              "relative rounded-[24px] border-2 border-dashed border-border overflow-hidden transition-colors hover:border-ink cursor-pointer",
              form.coverImage ? "border-solid border-border h-60" : "h-44"
            )}
            onClick={() => (document.getElementById("cover-input") as HTMLInputElement)?.click()}
          >
            <input
              id="cover-input"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleCoverUpload(f); }}
            />
            {form.coverImage ? (
              <>
                <img src={form.coverImage.url} alt="Cover" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); set("coverImage", null); }}
                  className="absolute top-3 right-3 p-1.5 bg-black/60 text-white rounded-2xl hover:bg-black/80"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                {uploadingCover ? (
                  <Loader size="large" />
                ) : (
                  <>
                    <ImageIcon className="w-8 h-8" />
                    <p className="text-sm font-medium">Click to replace cover image</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Title */}
          <textarea
            placeholder="Article title…"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            rows={2}
            className="w-full text-2xl font-bold bg-transparent border-none resize-none focus:outline-none placeholder:text-muted-foreground/40 leading-tight"
          />

          {/* Excerpt */}
          <textarea
            placeholder="Short excerpt…"
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            rows={2}
            className="w-full text-sm bg-transparent border-none resize-none focus:outline-none text-muted-foreground placeholder:text-muted-foreground/40 leading-relaxed"
          />

          <div className="h-px bg-border/60" />

          <RichEditor value={htmlContent} onChange={setHtmlContent} initialHtml={initialHtml} />

          {/* SEO accordion */}
          <div className="border border-border rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSeo(!showSeo)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-muted-foreground" />
                SEO settings
              </div>
              <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", showSeo && "rotate-180")} />
            </button>
            {showSeo && (
              <div className="px-4 pb-4 space-y-3 border-t border-border">
                <div className="pt-3">
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Meta title</label>
                  <input
                    value={form.seo.metaTitle}
                    onChange={(e) => set("seo", { ...form.seo, metaTitle: e.target.value })}
                    maxLength={70}
                    className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Meta description</label>
                  <textarea
                    value={form.seo.metaDescription}
                    onChange={(e) => set("seo", { ...form.seo, metaDescription: e.target.value })}
                    maxLength={160}
                    rows={2}
                    className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink resize-none bg-background"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border p-4 space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground">Post settings</h3>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Language</label>
              <Select
                value={form.lang}
                onChange={(e) => set("lang", e.target.value as "fr" | "en")}
                className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Type</label>
              <Select
                value={form.postType}
                onChange={(e) => set("postType", e.target.value)}
                className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
              >
                {postTypes.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <Toggle on={form.isFeatured} onChange={(v) => set("isFeatured", v)} label="Featured article" />
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Star className="w-3.5 h-3.5" /> Featured article
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border p-4 space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Author
            </h3>
            <Select
              value={form.author}
              onChange={(e) => set("author", e.target.value)}
              className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
            >
              <option value="">Select author…</option>
              {authors.map((a) => <option key={a._id} value={a._id}>{a.displayName}</option>)}
            </Select>
          </div>

          <div className="rounded-2xl border border-border p-4 space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Category
            </h3>
            <Select
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              className="w-full px-3 py-2 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
            >
              <option value="">Select category…</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>

          <div className="rounded-2xl border border-border p-4 space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" /> Tags
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {form.tags.map((tid) => (
                <TagChip key={tid} label={tagName(tid)} onRemove={() => removeTagById(tid)} />
              ))}
            </div>
            <div className="relative">
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Search tags…"
                className="w-full px-3 py-1.5 rounded-2xl border border-border text-sm focus:outline-none focus:ring-1 focus:ring-ink bg-background"
              />
              {tagInput && filteredTagSuggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border rounded-2xl overflow-hidden shadow-float z-10">
                  {filteredTagSuggestions.slice(0, 6).map((t) => (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => { addTagById(t._id); setTagInput(""); }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </div>
  );
}