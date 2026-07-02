import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { db, auth } from "@/integrations/firebase/client";
import { ref as dbRef, onValue, push, set, remove, get, update } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Heart, MessageCircle, MapPin, Star, Loader2, Send, Sparkles, ThumbsUp, ThumbsDown } from "lucide-react";
import { categoryInfo } from "@/lib/civic";
import { toast } from "sonner";
import { MessagingSystem } from "@/components/MessagingSystem";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community Feed — NagarSeva" },
      { name: "description", content: "See civic reports from citizens across India. Like, rate and send your wishes of support." },
    ],
  }),
  component: CommunityPage,
});

type Issue = {
  id: string;
  category: string;
  description: string;
  photo_url: string | null;
  area: string;
  city: string;
  rating: number;
  status: string;
  created_at: string;
  reporter_name: string | null;
};

type Like = { issue_id: string; user_id: string };
type Comment = { id: string; issue_id: string; user_id: string; author_name: string | null; message: string; created_at: string; replies?: Comment[] };

function StarRow({ value }: { value: number }) {
  return (
    <div className="inline-flex">
      {[1,2,3,4,5].map((n) => (
        <Star key={n} className={`h-4 w-4 ${n <= value ? "fill-gold text-gold" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

function CommunityPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [openComment, setOpenComment] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [search, setSearch] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [commentRatings, setCommentRatings] = useState<Record<string, { upvotes: number; downvotes: number; userVote: 'up' | 'down' | null }>>({});

  // Firebase auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? null);
      setUserName(user?.displayName || user?.email || null);
    });
    return () => unsubscribe();
  }, []);

  const [issues, setIssues] = useState<any[]>([]);

  useEffect(() => {
    const issuesRef = dbRef(db, "issues");
    const unsubscribe = onValue(issuesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const issuesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        }));
        // Show resolved issues first, then others
        setIssues(issuesArray.sort((a, b) => {
          const aResolved = a.status === "resolved";
          const bResolved = b.status === "resolved";
          if (aResolved && !bResolved) return -1;
          if (!aResolved && bResolved) return 1;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }).slice(0, 60));
      } else {
        setIssues([]);
      }
    }, (error) => {
      console.error("Error fetching issues:", error);
    });

    return () => unsubscribe();
  }, []);

  // Real-time likes
  const [likeCounts, setLikeCounts] = useState<{ counts: Record<string, number>; mine: Set<string> }>({
    counts: {},
    mine: new Set()
  });

  useEffect(() => {
    if (!uid) return;

    const likesRef = dbRef(db, "likes");
    const unsubscribe = onValue(likesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const counts: Record<string, number> = {};
        const mine = new Set<string>();

        Object.entries(data).forEach(([key, value]: [string, any]) => {
          if (value.issue_id) {
            counts[value.issue_id] = (counts[value.issue_id] || 0) + 1;
            if (value.user_id === uid) {
              mine.add(value.issue_id);
            }
          }
        });

        setLikeCounts({ counts, mine });
      }
    });

    return () => unsubscribe();
  }, [uid]);

  // Real-time comments
  const [commentMap, setCommentMap] = useState<Record<string, Comment[]>>({});

  useEffect(() => {
    const commentsRef = dbRef(db, "comments");
    const unsubscribe = onValue(commentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const map: Record<string, Comment[]> = {};
        Object.entries(data).forEach(([issueId, comments]: [string, any]) => {
          if (typeof comments === 'object' && comments !== null) {
            map[issueId] = Object.entries(comments).map(([key, value]: [string, any]) => ({
              id: key,
              ...value
            })).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
          }
        });
        setCommentMap(map);
      }
    });

    return () => unsubscribe();
  }, []);

  async function toggleLike(issueId: string) {
    if (!uid) {
      toast.error("Please sign in to like reports");
      return;
    }

    try {
      // Check if already liked
      const likesRef = dbRef(db, "likes");
      const snapshot = await get(likesRef);
      const data = snapshot.val();
      
      if (data) {
        const existingLike = Object.entries(data).find(([key, value]: [string, any]) => 
          value.issue_id === issueId && value.user_id === uid
        );

        if (existingLike) {
          await remove(dbRef(db, `likes/${existingLike[0]}`));
          toast.success("Like removed");
          return;
        }
      }

      // Add new like
      await push(dbRef(db, "likes"), {
        issue_id: issueId,
        user_id: uid,
        created_at: new Date().toISOString()
      });
      toast.success("Liked!");
    } catch (error: any) {
      toast.error(error.message || "Failed to like");
    }
  }

  async function postComment(issueId: string) {
    if (!uid) {
      toast.error("Please sign in to comment");
      return;
    }

    if (!commentText.trim()) {
      toast.error("Please enter a comment");
      return;
    }

    try {
      await push(dbRef(db, `comments/${issueId}`), {
        user_id: uid,
        author_name: userName,
        message: commentText.trim(),
        created_at: new Date().toISOString()
      });
      setCommentText("");
      toast.success("Comment posted!");
    } catch (error: any) {
      toast.error(error.message || "Failed to post comment");
    }
  }

  async function postReply(issueId: string, commentId: string) {
    if (!uid) {
      toast.error("Please sign in to reply");
      return;
    }

    if (!commentText.trim()) {
      toast.error("Please enter a reply");
      return;
    }

    try {
      await push(dbRef(db, `comments/${issueId}/${commentId}/replies`), {
        author_name: userName,
        message: commentText.trim(),
        created_at: new Date().toISOString()
      });
      setCommentText("");
      setReplyingTo(null);
      toast.success("Reply posted!");
    } catch (error: any) {
      toast.error(error.message || "Failed to post reply");
    }
  }

  async function rateComment(commentId: string, vote: 'up' | 'down') {
    if (!uid) {
      toast.error("Please sign in to rate comments");
      return;
    }

    try {
      const ratingsRef = dbRef(db, `comment_ratings/${commentId}`);
      const snapshot = await get(ratingsRef);
      const data = snapshot.val();

      if (data) {
        const existingVote = Object.entries(data).find(([key, value]: [string, any]) => 
          value.user_id === uid
        );

        if (existingVote) {
          const currentVote = (existingVote[1] as any).vote;
          if (currentVote === vote) {
            // Remove vote
            await remove(dbRef(db, `comment_ratings/${commentId}/${existingVote[0]}`));
            toast.success("Vote removed");
          } else {
            // Change vote
            await update(dbRef(db, `comment_ratings/${commentId}/${existingVote[0]}`), { vote });
            toast.success("Vote updated");
          }
          return;
        }
      }

      // Add new vote
      await push(dbRef(db, `comment_ratings/${commentId}`), {
        user_id: uid,
        vote,
        created_at: new Date().toISOString()
      });
      toast.success("Vote recorded!");
    } catch (error: any) {
      toast.error(error.message || "Failed to rate comment");
    }
  }

  const filtered = issues.filter((i) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      i.description.toLowerCase().includes(q) ||
      i.area.toLowerCase().includes(q) ||
      i.city.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="container mx-auto px-4 md:px-6 py-12 max-w-5xl">
      <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Citizen Voices</div>
      <h1 className="mt-2 font-display text-4xl md:text-5xl text-foreground">Community Feed</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl">
        Every report below was submitted by a fellow citizen. Like the ones that matter to your area, send a wish of support, and help bring attention to what needs fixing.
      </p>
      <div className="gold-rule mt-6 mb-8" />

      {!uid && (
        <div className="text-center py-20 space-y-4">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-primary/10 mb-4">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h2 className="font-display text-2xl text-foreground">Sign in to view community reports</h2>
          <p className="text-muted-foreground max-w-md mx-auto">
            Join our community to see civic reports from citizens across India. Like, comment, and support issues that matter to your area.
          </p>
          <div className="flex gap-3 justify-center mt-6">
            <Button asChild size="lg">
              <Link to="/login">Sign In</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/signup">Create Account</Link>
            </Button>
          </div>
        </div>
      )}

      {uid && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-8">
            <Input
              placeholder="Search by area, city, category or keyword…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-md"
            />
            <div className="text-sm text-muted-foreground">{filtered.length} reports</div>
            <div className="ml-auto">
              <Button asChild>
                <Link to="/report"><Sparkles className="h-4 w-4" /> Add your report</Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((issue) => {
              const info = categoryInfo(issue.category);
              const liked = likeCounts.mine.has(issue.id);
              const likeCount = likeCounts.counts[issue.id] ?? 0;
              const issueComments = commentMap[issue.id] ?? [];
              const isOpen = openComment === issue.id;
              const isResolved = issue.status === "resolved";

              return (
                <article key={issue.id} className={`bg-card border rounded-xl overflow-hidden flex flex-col card-hover ${isResolved ? 'border-success/50 shadow-success/10' : 'border-border'}`}>
              {issue.photo_url ? (
                <div className="aspect-[16/10] overflow-hidden bg-muted">
                  <img src={issue.photo_url} alt={`${info.label} in ${issue.area}`} loading="lazy" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="aspect-[16/10] flex items-center justify-center bg-gradient-to-br from-secondary to-card border-b" style={{ borderColor: isResolved ? 'var(--success)' : 'var(--border)' }}>
                  <span className="h-12 w-12 rounded-full" style={{ background: info.color, opacity: 0.25 }} />
                </div>
              )}

              <div className="p-5 flex flex-col flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Badge variant="outline" style={{ color: info.color, borderColor: `${info.color}55`, backgroundColor: `${info.color}10` }}>{info.label}</Badge>
                    <div className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {issue.area}, {issue.city}
                    </div>
                  </div>
                  <StarRow value={issue.rating ?? 3} />
                </div>

                <p className="mt-3 text-sm text-foreground/90 leading-relaxed line-clamp-3">{issue.description}</p>

                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>by {issue.reporter_name || "Anonymous"}</span>
                  <span>·</span>
                  <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                  <span>·</span>
                  <span className={`uppercase tracking-wider ${isResolved ? 'text-success font-medium' : ''}`}>{issue.status.replace("_", " ")}</span>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border">
                  <Button size="sm" variant={liked ? "default" : "outline"} onClick={() => toggleLike(issue.id)} className={liked ? "bg-red-500 hover:bg-red-600 text-white" : ""}>
                    <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
                    {likeCount}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setOpenComment(isOpen ? null : issue.id); setCommentText(""); }}>
                    <MessageCircle className="h-4 w-4" />
                    {issueComments.length} {issueComments.length === 1 ? "comment" : "comments"}
                  </Button>
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-3">
                    {issueComments.length > 0 && (
                      <div className="max-h-60 overflow-y-auto space-y-2 pr-1 smooth-scroll">
                        {issueComments.map((w: Comment) => (
                          <div key={w.id} className="rounded-md bg-gradient-to-br from-secondary/80 to-secondary/40 px-3 py-2 text-sm border border-border/50">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                                <span className="font-medium text-foreground">{w.author_name || "Citizen"}</span>
                                <span>·</span>
                                <span>{new Date(w.created_at).toLocaleDateString()}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => rateComment(w.id, 'up')}
                                  className="h-6 w-6 p-0 text-success hover:text-success/80"
                                >
                                  <ThumbsUp className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => rateComment(w.id, 'down')}
                                  className="h-6 w-6 p-0 text-destructive hover:text-destructive/80"
                                >
                                  <ThumbsDown className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            <div className="text-foreground/90">{w.message}</div>
                            
                            {/* Nested replies */}
                            {w.replies && Object.keys(w.replies).length > 0 && (
                              <div className="mt-2 ml-4 space-y-2 border-l-2 border-primary/30 pl-3">
                                {Object.entries(w.replies).map(([replyId, reply]: [string, any]) => (
                                  <div key={replyId} className="p-2 bg-background/50 rounded border border-border/30">
                                    <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                                      <span className="font-medium text-primary">{reply.author_name}</span>
                                      <span>·</span>
                                      <span>{new Date(reply.created_at).toLocaleDateString()}</span>
                                    </div>
                                    <div className="text-foreground/90 text-xs">{reply.message}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {uid && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => { setReplyingTo(w.id); setCommentText(""); }}
                                className="mt-2 h-6 text-xs text-primary hover:text-primary/80"
                              >
                                Reply
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {uid ? (
                      <div className="flex gap-2">
                        <Textarea
                          rows={2}
                          maxLength={500}
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder={replyingTo ? "Write a reply..." : "Add a comment…"}
                          className="flex-1 border-primary/30 focus:border-primary"
                        />
                        <Button 
                          size="sm" 
                          onClick={() => replyingTo ? postReply(issue.id, replyingTo) : postComment(issue.id)} 
                          className="bg-primary hover:bg-primary/90"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground">
                        <Link to="/login" className="text-primary hover:underline font-medium">Sign in</Link> to comment.
                      </div>
                    )}
                    {replyingTo && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setReplyingTo(null); setCommentText(""); }}
                        className="text-xs"
                      >
                        Cancel reply
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && uid && (
        <div className="text-center py-20 text-muted-foreground">
          {issues.length === 0 ? (
            <>No reports yet. <Link to="/report" className="text-primary hover:underline">Be the first.</Link></>
          ) : "No reports match your search."}
        </div>
      )}
      
      {/* User Messaging System */}
      {uid && <MessagingSystem />}
        </>
      )}
    </div>
  );
}
