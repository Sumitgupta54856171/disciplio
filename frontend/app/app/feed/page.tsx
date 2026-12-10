"use client";

import { Flag, Heart, MessageCircle, Plus, Send, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Avatar, Badge, Button, Card, EmptyState, Modal, PageHeader } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import type { Post } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function FeedPage() {
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(2);
  const [order, setOrder] = useState("Newest");
  const [commentPost, setCommentPost] = useState<Post | null>(null);
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState("");
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [reportReason, setReportReason] = useState("Spam or manipulation");
  const [reportDetails, setReportDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const posts = [...data.posts].sort((a, b) => order === "Newest" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt));

  const create = async () => {
    if (body.trim().length < 3) { setError("Write at least 3 characters before posting."); return; }
    setPending("create"); setError("");
    try {
      await mutate("/posts", "POST", { body: body.trim(), visibility });
      setBody(""); toast("Post created and confirmed by the API.");
    } catch (caught) { setError(errorMessage(caught, "Post not confirmed. Your text is preserved.")); }
    finally { setPending(null); }
  };
  const like = async (post: Post) => {
    setPending(`like-${post.id}`);
    try { await mutate(`/posts/${post.id}/like`, post.likedByMe ? "DELETE" : "PUT"); toast(post.likedByMe ? "Like removed." : "Post liked."); }
    catch (caught) { toast(errorMessage(caught, "Like not confirmed."), "error"); }
    finally { setPending(null); }
  };
  const addComment = async () => {
    if (!commentPost || comment.trim().length < 2) { setCommentError("Write at least 2 characters for a comment."); return; }
    setPending("comment"); setCommentError("");
    try {
      await mutate(`/posts/${commentPost.id}/comments`, "POST", { body: comment.trim() });
      setComment(""); setCommentPost(null); toast("Comment added and confirmed by the API.");
    } catch (caught) { setCommentError(errorMessage(caught, "Comment not confirmed. Your text is preserved.")); }
    finally { setPending(null); }
  };
  const report = async () => {
    if (!reportPost) return;
    setPending("report"); setReportError("");
    try {
      await mutate("/reports", "POST", { kind: "abuse", postId: reportPost.id, reason: `${reportReason}: ${reportDetails.trim() || "Please review this post."}` });
      setReportPost(null); setReportDetails(""); toast("The API confirmed your report for moderation review.");
    } catch (caught) { setReportError(errorMessage(caught, "The report was not confirmed. Your entries are preserved.")); }
    finally { setPending(null); }
  };

  return <>
    <PageHeader title="Social feed" description="Share effort, lessons, and finalized achievements—not popularity claims. Likes are not a productivity or honesty score." />
    <div className="grid gap-5 lg:grid-cols-[1fr_19rem]"><div><Card><div className="flex items-center gap-3"><Avatar name={data.profile.name} size="sm" /><div><h2 className="font-bold">Share a clear note</h2><p className="text-xs text-muted">Do not post private evidence or claim self-reports are verified.</p></div></div><label htmlFor="post-body" className="sr-only">Post text</label><textarea id="post-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} rows={4} placeholder="What did you learn, finish, or need to adjust?" className="mt-4 w-full rounded-xl border border-line bg-canvas p-3 text-sm outline-none focus:border-primary" /><div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"><div className="flex items-center gap-2"><label htmlFor="post-visibility" className="shrink-0 text-xs font-semibold text-muted">Visibility</label><ModernSelect id="post-visibility" value={visibility} onValueChange={setVisibility} options={[{ value: "PUBLIC", label: "Public" }, { value: "PRIVATE", label: "Private" }]} className="min-h-11 w-auto min-w-0 flex-1 sm:flex-none" /></div><span className="text-xs text-muted sm:ml-auto">{body.length}/1000</span><Button loading={pending === "create"} onClick={() => void create()}><Send size={16} /> Publish post</Button></div>{error && <p role="alert" className="mt-3 rounded-xl bg-danger/8 p-3 text-sm text-danger">{error}</p>}</Card>
      <div className="my-5 flex min-w-0 flex-wrap items-center gap-3"><div className="flex min-w-0 flex-1 items-center gap-2"><SlidersHorizontal size={17} className="shrink-0 text-primary" /><label htmlFor="feed-order" className="shrink-0 text-xs font-bold">Feed order</label><ModernSelect id="feed-order" value={order} onValueChange={setOrder} options={[{ value: "Newest", label: "Newest" }, { value: "Oldest", label: "Oldest" }]} className="min-h-11 w-auto min-w-0 flex-1" /></div><Badge className="ml-auto">{data.posts.length} posts</Badge></div>
      {posts.length ? <div className="space-y-4">{posts.slice(0, limit).map((post) => <article key={post.id} className="surface p-5"><div className="flex items-center gap-3"><Avatar name={post.author.name} size="sm" /><div className="min-w-0 flex-1"><div className="break-words text-sm font-bold">{post.author.name}</div><div className="break-words text-xs text-muted">@{post.author.username} · {formatDate(post.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div></div><Badge>{post.visibility}</Badge></div><p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{post.body}</p><div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3"><Button variant="ghost" size="sm" loading={pending === `like-${post.id}`} aria-pressed={post.likedByMe} onClick={() => void like(post)}><Heart size={17} fill={post.likedByMe ? "currentColor" : "none"} /> {post.likes} {post.likedByMe ? "Liked" : "Like"}</Button><Button variant="ghost" size="sm" onClick={() => { setCommentPost(post); setCommentError(""); }}><MessageCircle size={17} /> {post.comments.length} Comments</Button>{post.author.username !== data.profile.username && <Button variant="ghost" size="sm" onClick={() => { setReportPost(post); setReportError(""); }}><Flag size={15} /> Report</Button>}{post.author.username === data.profile.username && <span className="inline-flex min-h-11 items-center px-2 text-xs text-muted">Your post</span>}</div></article>)}</div> : <EmptyState icon={<MessageCircle />} title="No posts in your feed" description="The current account data contains no posts. Write the first note or check again later." />}
      {limit < posts.length ? <Button variant="outline" className="mt-5 w-full" onClick={() => setLimit(limit + 3)}><Plus size={16} /> Load more ({posts.length - limit} remaining)</Button> : posts.length > 0 ? <p className="py-5 text-center text-xs text-muted">End of the current feed.</p> : null}</div>
      <aside className="space-y-5"><Card><h2 className="font-bold">A healthier social loop</h2><ul className="mt-3 space-y-3 text-sm text-muted"><li>Celebrate useful reflection, not inflated output.</li><li>Timer data and self-reports are not independent verification.</li><li>Report manipulation or abusive content without public pile-ons.</li></ul></Card><Card><h2 className="font-bold">Your privacy</h2><p className="mt-2 text-sm text-muted">Public profile visibility, stats, and AI consent are separate settings.</p><a href="/app/settings" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-primary">Review privacy settings</a></Card></aside></div>
    <Modal open={!!commentPost} onClose={() => { if (pending !== "comment") setCommentPost(null); }} title="Comments" description={commentPost ? `On ${commentPost.author.name}'s post` : undefined}>{commentPost && <><div className="max-h-72 space-y-3 overflow-y-auto">{commentPost.comments.length ? commentPost.comments.map((item) => <div key={item.id} className="rounded-xl border border-line bg-canvas p-3 shadow-[var(--depth-inset)]"><div className="text-xs font-bold">{item.author} <span className="font-normal text-muted">· {formatDate(item.createdAt)}</span></div><p className="mt-1 text-sm">{item.body}</p></div>) : <p className="p-4 text-center text-sm text-muted">No comments yet. Add a useful, respectful response.</p>}</div><label htmlFor="comment-body" className="mt-4 block text-sm font-bold">Your comment<textarea id="comment-body" value={comment} onChange={(event) => setComment(event.target.value)} rows={3} maxLength={500} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label>{commentError && <p role="alert" className="mt-2 text-sm text-danger">{commentError}</p>}<div className="modal-actions mt-4 flex justify-end"><Button loading={pending === "comment"} onClick={() => void addComment()}>Add comment</Button></div></>}</Modal>
    <Modal open={!!reportPost} onClose={() => { if (pending !== "report") setReportPost(null); }} title="Report this post" description="Submit the report to the API for moderation. No case or action is confirmed until the request succeeds."><label htmlFor="post-report-reason" className="text-sm font-bold">Reason</label><ModernSelect id="post-report-reason" value={reportReason} onValueChange={setReportReason} options={["Spam or manipulation", "Abusive content", "Privacy concern", "Misleading verification claim"].map((item) => ({ value: item, label: item }))} className="mt-2" /><label className="mt-4 block text-sm font-bold">Additional context <span className="font-normal text-muted">(optional)</span><textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" placeholder="Describe the concern without adding unnecessary private information." /></label>{reportError && <p role="alert" className="mt-2 text-sm text-danger">{reportError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={pending === "report"} onClick={() => setReportPost(null)}>Cancel</Button><Button variant="danger" loading={pending === "report"} onClick={() => void report()}>Submit report</Button></div></Modal>
  </>;
}
