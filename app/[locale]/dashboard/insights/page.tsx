"use client";

import { done, failed } from '@/components/feedback/notify';
import { Loader } from '@/components/brand/Loader';
import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Plus, Search, MoreHorizontal, Eye, Edit2, Trash2, Star, StarOff, Clock, CheckCircle2,
  FileText, AlertCircle, Archive, TrendingUp, X, Newspaper, RefreshCw, BookOpen,
} from '@/components/icons';
import { AppSidebar } from '@/components/dashboard/Sidebar';
import { NavDash } from '@/components/dashboard/NavDash';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { insightsAdminApi, AdminStats } from "@/lib/insights-api";
import type { InsightPost } from "@/types/insights";

// ─── Types ────────────────────────────────────────────────────────────────────

type PostStatus = "draft" | "review" | "scheduled" | "published" | "archived";
type PostType   = "article" | "neighborhood_guide" | "market_report" | "fraud_alert" | "ai_insight";

type Post = InsightPost;

interface Meta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<PostStatus, { label: string; icon: any; dot: string; bg: string; text: string }> = {
  published: { label: "Published", icon: CheckCircle2, dot: "bg-[#008A05]", bg: "bg-[#EAF6EE]",  text: "text-[#0B7A37]" },
  draft:     { label: "Draft",     icon: FileText,     dot: "bg-ink-faint",    bg: "bg-surface-hover",    text: "text-ink-soft"   },
  review:    { label: "In Review", icon: AlertCircle,  dot: "bg-[#E0912F]",   bg: "bg-[#FFF5E6]",    text: "text-[#B25E02]"  },
  scheduled: { label: "Scheduled", icon: Clock,        dot: "bg-ink",    bg: "bg-surface-hover",     text: "text-ink"   },
  archived:  { label: "Archived",  icon: Archive,      dot: "bg-destructive",     bg: "bg-[#FDF0EE]",      text: "text-destructive"    },
};

const POST_TYPE_LABELS: Record<PostType, string> = {
  article:            "Article",
  neighborhood_guide: "Neighborhood Guide",
  market_report:      "Market Report",
  fraud_alert:        "Fraud Alert",
  ai_insight:         "AI Insight",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function formatViews(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon: Icon, color }: {
  label: string; value: number | string; icon: any; color: string;
}) {
  return (
    <div className="bg-white border border-line rounded-[24px] p-5 flex items-center gap-4">
      <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0", color)}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-semibold text-ink leading-none">{value}</p>
        <p className="text-[13px] text-ink-muted mt-1">{label}</p>
      </div>
    </div>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: PostStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold", cfg.bg, cfg.text)}>
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ hasFilters, onClear }: { hasFilters: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 bg-surface-alt rounded-[24px] flex items-center justify-center mb-4">
        <Newspaper className="w-8 h-8 text-ink-faint" />
      </div>
      <p className="text-[17px] font-semibold text-ink">
        {hasFilters ? "No articles match your filters" : "No articles yet"}
      </p>
      <p className="text-[14px] text-ink-muted mt-1.5 max-w-sm">
        {hasFilters
          ? "Try adjusting your search or filters to find what you're looking for."
          : "Get started by creating your first insight article."}
      </p>
      {hasFilters ? (
        <button onClick={onClear} className="mt-5 text-[14px] font-semibold text-ink hover:underline">
          Clear all filters
        </button>
      ) : (
        <Link href="/dashboard/insights/new">
          <Button className="mt-5 bg-ink hover:bg-black text-white rounded-full h-11 px-5 font-semibold text-[14px]">
            <Plus className="w-4 h-4 mr-2" /> Write your first article
          </Button>
        </Link>
      )}
    </div>
  );
}

// ─── CMS Content (uses useSearchParams — must be inside Suspense) ─────────────

function InsightsCMSContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();

  const { user, token } = useAuth();
  const isAdmin = user?.role === "admin";

  // ── State ──────────────────────────────────────────────────────────────────
  const [posts, setPosts]               = useState<Post[]>([]);
  const [meta, setMeta]                 = useState<Meta>({ total: 0, page: 1, limit: 15, totalPages: 0 });
  const [stats, setStats]               = useState<AdminStats | null>(null);
  const [isLoading, setIsLoading]       = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [search,   setSearch]   = useState(searchParams.get("q")      || "");
  const [status,   setStatus]   = useState(searchParams.get("status") || "all");
  const [postType, setPostType] = useState(searchParams.get("type")   || "all");
  const [sortBy,   setSortBy]   = useState(searchParams.get("sort")   || "createdAt");
  const [page,     setPage]     = useState(Number(searchParams.get("page") || 1));

  // ── Fetch Posts ────────────────────────────────────────────────────────────
  const fetchPosts = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setIsLoading(true);
    else         setIsRefreshing(true);
    try {
      const result = await insightsAdminApi.getPosts({
        ...(status   !== "all" && { status }),
        ...(postType !== "all" && { postType }),
        ...(search               && { q: search }),
        sortBy,
        sortOrder: "desc",
        page,
        limit: 15,
      });
      setPosts(result.data ?? []);
      setMeta(result.meta  ?? { total: 0, page: 1, limit: 15, totalPages: 0 });
    } catch (err) {
      console.error("[InsightsCMS] fetchPosts:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [token, status, postType, search, sortBy, page]);

  // ── Fetch Stats ────────────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const result = await insightsAdminApi.getStats();
      setStats(result);
    } catch (err) {
      console.error("[InsightsCMS] fetchStats:", err);
    }
  }, [token]);

  useEffect(() => {
    fetchPosts();
    fetchStats();
  }, [fetchPosts]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const handlePublish = async (id: string) => {
    setActionLoading(id + "-publish");
    try {
      await insightsAdminApi.publish(id);
      done('Article published', 'Article publié');
      fetchPosts(true);
    } catch (err) {
      failed(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleFeatured = async (post: Post) => {
    setActionLoading(post._id + "-feature");
    try {
      await insightsAdminApi.toggleFeatured(post._id, !post.isFeatured);
      done(post.isFeatured ? 'No longer featured' : 'Article featured', post.isFeatured ? "Retiré de la une" : 'Article mis à la une');
      fetchPosts(true);
    } catch (err) {
      failed(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(deleteTarget._id + "-delete");
    try {
      await insightsAdminApi.delete(deleteTarget._id);
      setDeleteTarget(null);
      done('Article deleted', 'Article supprimé');
      fetchPosts(true);
      fetchStats();
    } catch (err) {
      failed(err);
    } finally {
      setActionLoading(null);
    }
  };

  const clearFilters = () => {
    setSearch(""); setStatus("all"); setPostType("all"); setPage(1);
  };

  const hasFilters = search !== "" || status !== "all" || postType !== "all";

  return (
    <div className="flex-1 min-h-screen bg-white">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ── Page Header ──────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.16em]  text-ink mb-1.5">
              Content Management
            </p>
            <h1 className="text-ink text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">Insights</h1>
            <p className="text-[14px] text-ink-muted mt-1">
              Manage articles, market reports, and editorial content.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchPosts(true)}
              disabled={isRefreshing}
              className="w-10 h-10 flex items-center justify-center rounded-full border border-line-strong bg-white hover:bg-surface-alt text-ink-muted transition-colors"
            >
              {isRefreshing ? <Loader className="text-current" /> : <RefreshCw className="w-4 h-4" />}
            </button>
            <Link href="/dashboard/insights/new">
              <Button className="bg-ink hover:bg-black text-white h-10 px-5 rounded-full font-semibold text-[14px] gap-2">
                <Plus className="w-4 h-4" /> New Article
              </Button>
            </Link>
          </div>
        </div>

        {/* ── Stats Row ────────────────────────────────────────────────────── */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
            <StatCard label="Total"     value={stats.total}     icon={BookOpen}     color="bg-surface-hover text-ink-soft" />
            <StatCard label="Published" value={stats.published} icon={CheckCircle2} color="bg-[#EAF6EE] text-[#0B7A37]" />
            <StatCard label="Drafts"    value={stats.draft}     icon={FileText}     color="bg-surface-hover text-ink-muted" />
            <StatCard label="In Review" value={stats.review}    icon={AlertCircle}  color="bg-[#FFF5E6] text-[#B25E02]" />
            <StatCard label="Featured"  value={stats.featured}  icon={Star}         color="bg-[#FFF5E6] text-[#B25E02]" />
            <StatCard label="Trending"  value={stats.trending}  icon={TrendingUp}   color="bg-surface-hover text-ink" />
          </div>
        )}

        {/* ── Filters Bar ──────────────────────────────────────────────────── */}
        <div className="bg-white border border-line rounded-[24px] p-4 mb-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-faint" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search articles..."
              className="w-full pl-10 pr-4 h-10 bg-surface-alt border border-transparent rounded-2xl text-[14px] text-ink placeholder:text-ink-faint focus:outline-none focus:bg-white focus:border-ink transition-all"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint hover:text-ink-muted">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-[160px] h-10 rounded-2xl border-line bg-surface-alt text-[14px] font-medium text-ink focus:ring-0 focus:border-ink">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-line">
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={postType} onValueChange={(v) => { setPostType(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-[180px] h-10 rounded-2xl border-line bg-surface-alt text-[14px] font-medium text-ink focus:ring-0 focus:border-ink">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-line">
              <SelectItem value="all">All types</SelectItem>
              {Object.entries(POST_TYPE_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-[160px] h-10 rounded-2xl border-line bg-surface-alt text-[14px] font-medium text-ink focus:ring-0 focus:border-ink">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-2xl border-line">
              <SelectItem value="createdAt">Newest first</SelectItem>
              <SelectItem value="publishedAt">Recently published</SelectItem>
              <SelectItem value="viewCount">Most viewed</SelectItem>
              <SelectItem value="updatedAt">Recently updated</SelectItem>
            </SelectContent>
          </Select>
          {hasFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-ink transition-colors whitespace-nowrap px-2">
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>

        {/* ── Results meta ─────────────────────────────────────────────────── */}
        {!isLoading && (
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-[13px] text-ink-muted">
              {meta.total} {meta.total === 1 ? "article" : "articles"}
              {hasFilters && " found"}
            </p>
          </div>
        )}

        {/* ── Table ────────────────────────────────────────────────────────── */}
        <div className="bg-white border border-line rounded-[24px] overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-line">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="px-6 py-4 flex gap-4 animate-pulse">
                  <div className="w-14 h-14 bg-surface-alt rounded-2xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-surface-alt rounded-2xl w-2/3" />
                    <div className="h-3 bg-surface-alt rounded-2xl w-1/3" />
                  </div>
                  <div className="w-24 h-6 bg-surface-alt rounded-full" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <EmptyState hasFilters={hasFilters} onClear={clearFilters} />
          ) : (
            <>
              <div className="hidden lg:grid grid-cols-[1fr_160px_120px_100px_80px_48px] gap-4 px-6 py-3 border-b border-line bg-surface-alt">
                <span className="text-[12px] font-semibold  tracking-[0.1em] text-ink-faint">Article</span>
                <span className="text-[12px] font-semibold  tracking-[0.1em] text-ink-faint">Status</span>
                <span className="text-[12px] font-semibold  tracking-[0.1em] text-ink-faint">Date</span>
                <span className="text-[12px] font-semibold  tracking-[0.1em] text-ink-faint">Views</span>
                <span className="text-[12px] font-semibold  tracking-[0.1em] text-ink-faint">Flags</span>
                <span />
              </div>
              <div className="divide-y divide-line">
                {posts.map((post) => (
                  <PostRow
                    key={post._id}
                    post={post}
                    isAdmin={isAdmin}
                    actionLoading={actionLoading}
                    onEdit={() => router.push(`/dashboard/insights/new/${post._id}/edit`)}
                    onView={() => window.open(`/insights/${post.slug}`, "_blank")}
                    onPublish={() => handlePublish(post._id)}
                    onToggleFeatured={() => handleToggleFeatured(post)}
                    onDelete={() => setDeleteTarget(post)}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* ── Pagination ───────────────────────────────────────────────────── */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between mt-6">
            <p className="text-[13px] text-ink-muted">
              Page {meta.page} of {meta.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-9 px-4 rounded-full border border-line-strong bg-white text-[13px] font-semibold text-ink hover:bg-surface-alt disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                const p = i + 1;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={cn(
                      "w-9 h-9 rounded-full text-[13px] font-semibold transition-colors",
                      page === p
                        ? "bg-ink text-white"
                        : "border border-line-strong bg-white text-ink hover:bg-surface-alt",
                    )}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))}
                disabled={page >= meta.totalPages}
                className="h-9 px-4 rounded-full border border-line-strong bg-white text-[13px] font-semibold text-ink hover:bg-surface-alt disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Delete Confirmation ───────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="sm:max-w-[420px] rounded-[24px] border-line p-0 overflow-hidden gap-0">
          <AlertDialogHeader className="px-6 py-6 border-b border-line">
            <AlertDialogTitle className="text-[20px] font-semibold text-ink">
              Delete article?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">
              <span className="font-semibold text-ink">"{deleteTarget?.title}"</span> will be permanently deleted.
              {deleteTarget?.status === "published" && (
                <span className="block mt-2 text-[#B25E02] font-medium">
                  This article is published — deleting it will decrement category and tag counts.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="px-6 py-4 bg-surface-alt flex flex-row gap-3 sm:space-x-0">
            <AlertDialogCancel className="flex-1 h-11 rounded-2xl border-line-strong text-[14px] font-semibold">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="flex-1 h-11 rounded-2xl bg-destructive hover:bg-[#A32C11] text-white text-[14px] font-semibold"
            >
              {actionLoading ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Page Shell (Suspense boundary wraps useSearchParams) ─────────────────────

export default function InsightsCMSPage() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset>
          <NavDash />
          <Suspense
            fallback={
              <div className="flex-1 min-h-screen bg-white flex items-center justify-center">
                <Loader size="large" />
              </div>
            }
          >
            <InsightsCMSContent />
          </Suspense>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

// ─── Post Row ─────────────────────────────────────────────────────────────────

function PostRow({
  post, isAdmin, actionLoading,
  onEdit, onView, onPublish, onToggleFeatured, onDelete,
}: {
  post: Post;
  isAdmin: boolean;
  actionLoading: string | null;
  onEdit: () => void;
  onView: () => void;
  onPublish: () => void;
  onToggleFeatured: () => void;
  onDelete: () => void;
}) {
  const isPublishLoading = actionLoading === post._id + "-publish";
  const isFeatureLoading = actionLoading === post._id + "-feature";
  const isDeleteLoading  = actionLoading === post._id + "-delete";

  const displayDate =
    post.status === "published" ? formatDate(post.publishedAt) :
    post.status === "scheduled" ? formatDate(post.scheduledAt) :
    formatDate(post.createdAt);

  const dateLabel =
    post.status === "scheduled" ? "Scheduled" :
    post.status === "published" ? "Published"  : "Created";

  return (
    <div className="px-4 sm:px-6 py-4 hover:bg-surface-alt transition-colors group">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-surface-alt shrink-0 overflow-hidden border border-line">
          {post.coverImage?.url ? (
            <img src={post.coverImage.url} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <FileText className="w-6 h-6 text-ink-faint" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-ink truncate leading-snug">
            {post.title}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="text-[12px] text-ink-muted">{post.author?.displayName}</span>
            <span className="text-line-strong">·</span>
            <span className="text-[12px] text-ink-muted">{post.category?.name}</span>
            <span className="text-line-strong">·</span>
            <span className="text-[12px] text-ink-faint">{POST_TYPE_LABELS[post.postType as PostType]}</span>
            <span className="text-line-strong">·</span>
            <span className="text-[12px] text-ink-faint">{post.readingTimeMinutes} min read</span>
          </div>
          <div className="flex items-center gap-2 mt-2 lg:hidden">
            <StatusBadge status={post.status as PostStatus} />
            <span className="text-[12px] text-ink-faint">{dateLabel} {displayDate}</span>
          </div>
        </div>
        <div className="hidden lg:block w-[160px] shrink-0">
          <StatusBadge status={post.status as PostStatus} />
        </div>
        <div className="hidden lg:block w-[120px] shrink-0">
          <p className="text-[13px] text-ink-muted">{displayDate}</p>
          <p className="text-[12px] text-ink-faint mt-0.5">{dateLabel}</p>
        </div>
        <div className="hidden lg:block w-[100px] shrink-0">
          <div className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-ink-faint" />
            <span className="text-[13px] font-medium text-ink-muted">{formatViews(post.viewCount)}</span>
          </div>
        </div>
        <div className="hidden lg:flex w-[80px] shrink-0 items-center gap-1.5">
          {post.isFeatured && (
            <span title="Featured" className="w-6 h-6 rounded-2xl bg-[#FFF5E6] flex items-center justify-center">
              <Star className="w-3.5 h-3.5 text-ink fill-ink" />
            </span>
          )}
          {post.isTrending && (
            <span title="Trending" className="w-6 h-6 rounded-2xl bg-surface-hover flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5 text-ink" />
            </span>
          )}
        </div>
        <div className="shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-8 h-8 rounded-full flex items-center justify-center text-ink-faint hover:bg-surface-alt hover:text-ink transition-colors focus:outline-none">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-2xl border-line-strong shadow-float p-1.5">
              <DropdownMenuItem onClick={onEdit} className="rounded-2xl text-[14px] font-medium cursor-pointer gap-2.5 py-2.5">
                <Edit2 className="w-4 h-4 text-ink-muted" /> Edit article
              </DropdownMenuItem>
              {post.status === "published" && (
                <DropdownMenuItem onClick={onView} className="rounded-2xl text-[14px] font-medium cursor-pointer gap-2.5 py-2.5">
                  <Eye className="w-4 h-4 text-ink-muted" /> View live
                </DropdownMenuItem>
              )}
              {isAdmin && post.status !== "published" && post.status !== "archived" && (
                <DropdownMenuItem onClick={onPublish} disabled={isPublishLoading} className="rounded-2xl text-[14px] font-medium cursor-pointer gap-2.5 py-2.5 text-[#0B7A37]">
                  <CheckCircle2 className="w-4 h-4" />
                  {isPublishLoading ? "Publishing..." : "Publish now"}
                </DropdownMenuItem>
              )}
              {isAdmin && (
                <DropdownMenuItem onClick={onToggleFeatured} disabled={isFeatureLoading} className="rounded-2xl text-[14px] font-medium cursor-pointer gap-2.5 py-2.5">
                  {post.isFeatured
                    ? <><StarOff className="w-4 h-4 text-ink-muted" /> Remove featured</>
                    : <><Star    className="w-4 h-4 text-ink-muted" /> Mark as featured</>}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="my-1 bg-surface-alt" />
              <DropdownMenuItem onClick={onDelete} disabled={isDeleteLoading} className="rounded-2xl text-[14px] font-medium cursor-pointer gap-2.5 py-2.5 text-destructive focus:bg-[#FDF0EE] focus:text-destructive">
                <Trash2 className="w-4 h-4" />
                {isDeleteLoading ? "Deleting..." : "Delete"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}