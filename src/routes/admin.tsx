import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState, useMemo, useEffect, useRef } from "react";
import { db } from "@/integrations/firebase/client";
import { ref as dbRef, onValue, update, remove, push } from 'firebase/database';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { CATEGORIES, INDIAN_CITIES, STATUSES, categoryInfo } from "@/lib/civic";
import { ClipboardList, AlertTriangle, Wrench, CheckCircle2, Shield, Trash2, X, ZoomIn, ZoomOut, MapPin, Phone, Edit2, Star, Plus, Search, ArrowUpDown, Heart, MessageCircle, Send, User, Clock, CheckCheck } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin Dashboard — NagarSeva" }] }),
  component: AdminPage,
});

const statusTone: Record<string, string> = {
  reported: "bg-warning/20 text-warning border-warning/40",
  in_progress: "bg-primary/10 text-primary border-primary/30",
  resolved: "bg-success/15 text-success border-success/30",
};

function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"issues" | "messages">("issues");

  const [issues, setIssues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Photo zoom modal state
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [currentPhoto, setCurrentPhoto] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  
  // Description edit state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<any>(null);
  const [editedDescription, setEditedDescription] = useState("");
  
  // Complaint details modal state
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<any>(null);
  
  // Comments state
  const [comments, setComments] = useState<Record<string, any[]>>({});
  const [replyText, setReplyText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  
  // Messaging state
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newChatMessage, setNewChatMessage] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const chatContainerRef = useRef<HTMLDivElement | null>(null);

  // Admin credentials
  const ADMIN_EMAIL = "sonudrg9621@gmail.com";
  const ADMIN_PASSWORD = "12121212";

  // Load persisted auth state
  useEffect(() => {
    try {
      const stored = localStorage.getItem("admin_authenticated");
      if (stored === "1") setIsAuthenticated(true);
    } catch (e) {
      // ignore
    }
  }, []);

  // Helper function to format date safely
  const formatDateTime = (dateString: string | undefined | null) => {
    if (!dateString) return 'Just now';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Just now';
      return date.toLocaleString();
    } catch {
      return 'Just now';
    }
  };

  const safeTs = (s: string | undefined | null) => {
    if (!s) return 0;
    const t = Date.parse(s);
    return isNaN(t) ? 0 : t;
  };

  const formatTime = (dateString: string | undefined | null) => {
    if (!dateString) return 'Just now';
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return 'Just now';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Just now';
    }
  };

  const formatDateShort = (dateString: string | undefined | null) => {
    if (!dateString) return '';
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString();
    } catch {
      return '';
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPass = password.trim();
    if (normalizedEmail === ADMIN_EMAIL.toLowerCase() && normalizedPass === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
      try { localStorage.setItem("admin_authenticated", "1"); } catch {}
      toast.success("Admin login successful");
    } else {
      toast.error("Invalid credentials");
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    try { localStorage.removeItem("admin_authenticated"); } catch {}
    setEmail("");
    setPassword("");
    toast("Logged out");
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    const issuesRef = dbRef(db, "issues");
    const unsubscribe = onValue(issuesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const issuesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        }));
        setIssues(issuesArray.sort((a, b) => safeTs(b.created_at) - safeTs(a.created_at)));
        
        // Fetch comment counts for each issue
        issuesArray.forEach((issue) => {
          const commentsRef = dbRef(db, `comments/${issue.id}`);
          onValue(commentsRef, (commentSnapshot) => {
            const commentData = commentSnapshot.val();
            const commentCount = commentData ? Object.keys(commentData).length : 0;
            setIssues(prev => prev.map(i => 
              i.id === issue.id ? { ...i, comment_count: commentCount } : i
            ));
          });
        });
      } else {
        setIssues([]);
      }
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching issues:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [isAuthenticated]);

  // Fetch conversations for messaging
  useEffect(() => {
    if (!isAuthenticated) return;

    const chatsRef = dbRef(db, "chats");
    const unsubscribe = onValue(chatsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const convs: any[] = [];
        Object.entries(data).forEach(([chatId, chatData]: [string, any]) => {
          const messages = Object.entries(chatData).map(([key, value]) => ({
            id: key,
            ...(value as any),
            })).sort((a, b) => safeTs(b.created_at) - safeTs(a.created_at));

          if (messages.length > 0) {
            const lastMsg = messages[0];
            const unreadCount = messages.filter((m: any) => !m.read && !m.is_admin).length;
            
            // Get the actual user name from the first non-admin message
            const userMsg = messages.find((m: any) => !m.is_admin);
            const userName = userMsg?.sender_name || lastMsg.sender_name || "Unknown User";
            
            convs.push({
              userId: chatId,
              userName: userName,
              lastMessage: lastMsg.message,
              lastMessageTime: lastMsg.created_at,
              unreadCount,
            });
          }
        });
        
        setConversations(convs.sort((a, b) => safeTs(b.lastMessageTime) - safeTs(a.lastMessageTime)));
      } else {
        setConversations([]);
      }
    }, (error) => {
      console.error("Error fetching conversations:", error);
    });

    return () => unsubscribe();
  }, [isAuthenticated]);

  // Fetch messages for selected conversation
  useEffect(() => {
    if (!isAuthenticated || !selectedConversation) return;

    console.log("Fetching messages for conversation:", selectedConversation);
    const messagesRef = dbRef(db, `chats/${selectedConversation}`);
    const unsubscribe = onValue(messagesRef, (snapshot) => {
      const data = snapshot.val();
      console.log("Messages data received:", data);
      if (data) {
        const messagesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        })).sort((a, b) => safeTs(a.created_at) - safeTs(b.created_at));
        
        console.log("Processed messages:", messagesArray);
        setChatMessages(messagesArray);
      } else {
        console.log("No messages data found");
        setChatMessages([]);
      }
    }, (error) => {
      console.error("Error fetching messages:", error);
    });

    return () => unsubscribe();
  }, [isAuthenticated, selectedConversation]);

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await update(dbRef(db, `issues/${id}`), { status: newStatus });
      toast.success("Status updated");
    } catch (error: any) {
      toast.error(error.message || "Update failed");
    }
  };

  const deleteReport = async (id: string) => {
    if (!confirm("Are you sure you want to delete this report?")) return;
    try {
      await remove(dbRef(db, `issues/${id}`));
      toast.success("Report deleted");
    } catch (error: any) {
      toast.error(error.message || "Delete failed");
    }
  };

  const sendChatMessage = async () => {
    if (!selectedConversation || !newChatMessage.trim()) return;

    try {
      await push(dbRef(db, `chats/${selectedConversation}`), {
        sender_id: "admin",
        sender_name: "Admin",
        recipient_id: selectedConversation,
        message: newChatMessage.trim(),
        created_at: new Date().toISOString(),
        read: false,
        is_admin: true,
      });
      
      setNewChatMessage("");
      toast.success("Message sent!");
    } catch (error) {
      toast.error("Failed to send message");
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!confirm("Are you sure you want to delete this conversation?")) return;
    
    try {
      await remove(dbRef(db, `chats/${conversationId}`));
      if (selectedConversation === conversationId) {
        setSelectedConversation(null);
        setChatMessages([]);
      }
      toast.success("Conversation deleted");
    } catch (error) {
      toast.error("Failed to delete conversation");
    }
  };

  const markConversationAsRead = async () => {
    if (!selectedConversation) return;

    try {
      const updates: Record<string, any> = {};
      chatMessages.forEach((msg: any) => {
        if (!msg.read && !msg.is_admin) {
          updates[`chats/${selectedConversation}/${msg.id}/read`] = true;
        }
      });
      
      if (Object.keys(updates).length > 0) {
        await update(dbRef(db), updates);
      }
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  useEffect(() => {
    if (selectedConversation) {
      markConversationAsRead();
    }
  }, [selectedConversation, chatMessages]);

  // Auto-scroll chat to bottom when messages update
  useEffect(() => {
    try {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({ top: chatContainerRef.current.scrollHeight, behavior: 'smooth' });
      }
    } catch (e) {
      // ignore
    }
  }, [chatMessages]);

  const openPhotoModal = (photoUrl: string) => {
    setCurrentPhoto(photoUrl);
    setZoomLevel(1);
    setPhotoModalOpen(true);
  };

  const closePhotoModal = () => {
    setPhotoModalOpen(false);
    setCurrentPhoto(null);
    setZoomLevel(1);
  };

  const openEditModal = (issue: any) => {
    setEditingIssue(issue);
    setEditedDescription(issue.description || "");
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingIssue(null);
    setEditedDescription("");
  };

  const saveDescription = async () => {
    if (!editingIssue) return;
    try {
      await update(dbRef(db, `issues/${editingIssue.id}`), { description: editedDescription });
      toast.success("Description updated");
      closeEditModal();
    } catch (error: any) {
      toast.error(error.message || "Update failed");
    }
  };

  const deleteDescription = async () => {
    if (!editingIssue) return;
    if (!confirm("Are you sure you want to delete the description?")) return;
    try {
      await update(dbRef(db, `issues/${editingIssue.id}`), { description: "" });
      toast.success("Description deleted");
      closeEditModal();
    } catch (error: any) {
      toast.error(error.message || "Delete failed");
    }
  };

  const openInMaps = (lat: number, lng: number) => {
    const url = `https://www.google.com/maps?q=${lat},${lng}`;
    window.open(url, '_blank');
  };

  const callDepartment = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const openDetailsModal = (issue: any) => {
    setSelectedIssue(issue);
    setDetailsModalOpen(true);
  };

  const closeDetailsModal = () => {
    setDetailsModalOpen(false);
    setSelectedIssue(null);
    setReplyText("");
    setReplyingTo(null);
  };

  // Fetch comments for selected issue
  useEffect(() => {
    if (!selectedIssue || !detailsModalOpen) return;

    const commentsRef = dbRef(db, `comments/${selectedIssue.id}`);
    const unsubscribe = onValue(commentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const commentsArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        })).sort((a, b) => safeTs(a.created_at) - safeTs(b.created_at));
        setComments(prev => ({ ...prev, [selectedIssue.id]: commentsArray }));
      } else {
        setComments(prev => ({ ...prev, [selectedIssue.id]: [] }));
      }
    });

    return () => unsubscribe();
  }, [selectedIssue, detailsModalOpen]);

  const postReply = async (commentId: string | null) => {
    if (!selectedIssue) return;
    if (!replyText.trim()) {
      toast.error("Please enter a reply");
      return;
    }

    try {
      if (commentId) {
        // Reply to existing comment
        await push(dbRef(db, `comments/${selectedIssue.id}/${commentId}/replies`), {
          author_name: "Admin",
          message: replyText.trim(),
          created_at: new Date().toISOString()
        });
      } else {
        // New admin comment
        await push(dbRef(db, `comments/${selectedIssue.id}`), {
          user_id: "admin",
          author_name: "Admin",
          message: replyText.trim(),
          created_at: new Date().toISOString()
        });
      }
      setReplyText("");
      setReplyingTo(null);
      toast.success("Reply posted!");
    } catch (error: any) {
      toast.error(error.message || "Failed to post reply");
    }
  };

  const getStatusBadgeClass = (status: string) => {
    return statusTone[status] + " text-[10px] sm:text-xs";
  };

  const filtered = useMemo(() => issues.filter((i: any) => {
    if (city !== "all" && i.city !== city) return false;
    if (category !== "all" && i.category !== category) return false;
    if (status !== "all" && i.status !== status) return false;
    if (search && !`${i.area} ${i.description} ${i.department}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [issues, city, category, status, search]);

  const stats = {
    total: filtered.length,
    reported: filtered.filter((i: any) => i.status === "reported").length,
    progress: filtered.filter((i: any) => i.status === "in_progress").length,
    resolved: filtered.filter((i: any) => i.status === "resolved").length,
  };

  // Additional detailed statistics
  const detailedStats = useMemo(() => {
    const byCategory: Record<string, number> = {};
    const byCity: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const withPhoto = filtered.filter((i: any) => i.photo_url).length;
    const withDescription = filtered.filter((i: any) => i.description && i.description.length > 0).length;
    const avgRating = filtered.length > 0 
      ? filtered.reduce((sum: number, i: any) => sum + (i.rating || 0), 0) / filtered.length 
      : 0;
    
    filtered.forEach((i: any) => {
      byCategory[i.category] = (byCategory[i.category] ?? 0) + 1;
      byCity[i.city] = (byCity[i.city] ?? 0) + 1;
      byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;
    });

    return {
      byCategory,
      byCity,
      byStatus,
      withPhoto,
      withDescription,
      avgRating: avgRating.toFixed(1),
      photoPercentage: filtered.length > 0 ? ((withPhoto / filtered.length) * 100).toFixed(1) : 0,
      descriptionPercentage: filtered.length > 0 ? ((withDescription / filtered.length) * 100).toFixed(1) : 0,
    };
  }, [filtered]);

  // Department-wise breakdown for routing visibility
  const byDepartment = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((i: any) => { m[i.department] = (m[i.department] ?? 0) + 1; });
    return Object.entries(m).sort(([, a], [, b]) => b - a);
  }, [filtered]);

  // Show login form if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6">
        <div className="w-full max-w-md bg-card border border-border rounded-xl p-8">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
                <Shield className="h-6 w-6" />
              </div>
              <div className="font-display text-2xl text-foreground">NagarSeva Admin</div>
            </div>
            <p className="text-muted-foreground">Enter your admin credentials to access the dashboard</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Admin Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sonudrg9621@gmail.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <Button type="submit" className="w-full" size="lg">
              Login to Dashboard
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-3 sm:px-4 md:px-6 py-6 md:py-8 lg:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4 md:mb-6">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Authority workspace</div>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground mt-2 text-xs sm:text-sm md:text-base">Filter, triage, and resolve civic reports across departments.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleLogout} className="h-8 sm:h-9">
            Logout
          </Button>
        </div>
      </div>
      <div className="gold-rule mt-3 mb-4 md:mb-6 lg:mb-8" />

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-4 md:mb-6">
        {[
          { label: "Total", value: stats.total, icon: ClipboardList, color: "text-foreground" },
          { label: "Reported", value: stats.reported, icon: AlertTriangle, color: "text-warning" },
          { label: "In Progress", value: stats.progress, icon: Wrench, color: "text-primary" },
          { label: "Resolved", value: stats.resolved, icon: CheckCircle2, color: "text-success" },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-3 sm:p-4 md:p-5 shadow-sm hover:shadow-md transition">
            <div className="flex items-center justify-between">
              <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
              <s.icon className={`h-3 w-3 sm:h-4 sm:w-4 ${s.color}`} />
            </div>
            <div className="font-display text-xl sm:text-2xl md:text-4xl mt-1 sm:mt-2 text-foreground">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Detailed Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 md:gap-4 mb-4 md:mb-6">
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">With Photo</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{detailedStats.withPhoto}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">{detailedStats.photoPercentage}%</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">With Desc</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{detailedStats.withDescription}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">{detailedStats.descriptionPercentage}%</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">Avg Rating</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{detailedStats.avgRating}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">/ 5.0</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">Categories</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{Object.keys(detailedStats.byCategory).length}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">Types</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">Cities</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{Object.keys(detailedStats.byCity).length}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">Locations</div>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 sm:p-4 shadow-sm">
          <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground">Departments</div>
          <div className="font-display text-lg sm:text-xl md:text-2xl mt-1 text-foreground">{byDepartment.length}</div>
          <div className="text-[10px] sm:text-xs text-muted-foreground">Active</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 sm:gap-3 mb-4 md:mb-6">
        <Button
          variant={activeTab === "issues" ? "default" : "outline"}
          onClick={() => setActiveTab("issues")}
          className="flex-1 text-xs sm:text-sm h-9 sm:h-10 shadow-sm"
        >
          <ClipboardList className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
          Issues
        </Button>
        <Button
          variant={activeTab === "messages" ? "default" : "outline"}
          onClick={() => setActiveTab("messages")}
          className="flex-1 text-xs sm:text-sm h-9 sm:h-10 shadow-sm relative"
        >
          <MessageCircle className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
          Messages
          {conversations.filter(c => c.unreadCount > 0).length > 0 && (
            <Badge className="ml-1 sm:ml-2 bg-destructive text-destructive-foreground text-[10px] sm:text-xs h-4 sm:h-5 min-w-[16px] sm:min-w-[20px] absolute -top-1 -right-1">
              {conversations.filter(c => c.unreadCount > 0).reduce((sum, c) => sum + c.unreadCount, 0)}
            </Badge>
          )}
        </Button>
      </div>

      {/* Filters - Only show on Issues tab */}
      {activeTab === "issues" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-4 md:mb-6 bg-card border border-border rounded-xl p-3 sm:p-4 md:p-5 shadow-sm">
          <div className="space-y-1 sm:space-y-1.5"><Label className="text-[10px] sm:text-xs">Search</Label><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Area, dept, keyword…" className="text-xs sm:text-sm" /></div>
          <div className="space-y-1 sm:space-y-1.5"><Label className="text-[10px] sm:text-xs">City</Label>
            <Select value={city} onValueChange={setCity}><SelectTrigger className="text-xs sm:text-sm"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All</SelectItem>{INDIAN_CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1 sm:space-y-1.5"><Label className="text-[10px] sm:text-xs">Category</Label>
            <Select value={category} onValueChange={setCategory}><SelectTrigger className="text-xs sm:text-sm"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All</SelectItem>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1 sm:space-y-1.5"><Label className="text-[10px] sm:text-xs">Status</Label>
            <Select value={status} onValueChange={setStatus}><SelectTrigger className="text-xs sm:text-sm"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All</SelectItem>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        {/* Issues Tab Content */}
        {activeTab === "issues" && (
          <>
            {/* Department routing panel */}
            <div className="lg:col-span-3 bg-card border border-border rounded-xl p-3 sm:p-4 md:p-5 h-fit order-2 lg:order-1 shadow-sm card-hover">
              <div className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground mb-2 sm:mb-3">Department load</div>
              <div className="space-y-2 sm:space-y-3">
                {byDepartment.map(([dept, count]) => (
                  <div key={dept}>
                    <div className="flex items-center justify-between text-xs sm:text-sm mb-1">
                      <span className="text-foreground truncate">{dept}</span>
                      <span className="font-mono text-muted-foreground shrink-0 ml-2">{count}</span>
                    </div>
                    <div className="h-1.5 sm:h-2 bg-secondary rounded overflow-hidden">
                      <div className="h-full bg-primary rounded transition-all duration-500" style={{ width: `${Math.min(100, (count / Math.max(1, stats.total)) * 100)}%` }} />
                    </div>
                  </div>
                ))}
                {byDepartment.length === 0 && <div className="text-xs sm:text-sm text-muted-foreground">No reports match.</div>}
              </div>
            </div>

            {/* Issues table */}
            <div className="lg:col-span-9 bg-card border border-border rounded-xl overflow-hidden order-1 lg:order-2 shadow-sm">
              <div className="overflow-x-auto -mx-3 sm:mx-0 px-3 sm:px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="hidden sm:table-cell text-[10px] sm:text-xs">Photo</TableHead>
                      <TableHead className="text-[10px] sm:text-xs">Category</TableHead>
                      <TableHead className="hidden md:table-cell text-[10px] sm:text-xs">Description</TableHead>
                      <TableHead className="hidden sm:table-cell text-[10px] sm:text-xs">Location</TableHead>
                      <TableHead className="hidden md:table-cell text-[10px] sm:text-xs">Reporter</TableHead>
                      <TableHead className="hidden lg:table-cell text-[10px] sm:text-xs">Department</TableHead>
                      <TableHead className="hidden lg:table-cell text-[10px] sm:text-xs">Rating</TableHead>
                      <TableHead className="hidden md:table-cell text-[10px] sm:text-xs">Likes</TableHead>
                      <TableHead className="hidden md:table-cell text-[10px] sm:text-xs">Comments</TableHead>
                      <TableHead className="text-[10px] sm:text-xs">Status</TableHead>
                      <TableHead className="text-[10px] sm:text-xs">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading && <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground text-xs sm:text-sm">Loading…</TableCell></TableRow>}
                    {!isLoading && filtered.length === 0 && <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground text-xs sm:text-sm">No matching reports.</TableCell></TableRow>}
                    {filtered.map((i: any) => {
                      const info = categoryInfo(i.category);
                      return (
                        <TableRow key={i.id}>
                          <TableCell className="hidden sm:table-cell">
                            {i.photo_url ? (
                              <button 
                                onClick={() => openPhotoModal(i.photo_url)}
                                className="cursor-pointer hover:opacity-80 transition"
                              >
                                <img src={i.photo_url} alt="Issue" className="h-10 w-10 sm:h-12 sm:w-12 object-cover rounded" />
                              </button>
                            ) : (
                              <div className="h-10 w-10 sm:h-12 sm:w-12 bg-muted rounded flex items-center justify-center text-muted-foreground text-[10px] sm:text-xs">
                                No photo
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center gap-2 text-xs sm:text-sm">
                              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full" style={{ background: info.color }} />
                              {info.label}
                            </span>
                          </TableCell>
                          <TableCell className="hidden md:table-cell max-w-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs sm:text-sm text-foreground line-clamp-2 flex-1">{i.description || "No description"}</div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(i)}
                                className="h-5 w-5 sm:h-6 sm:w-6 p-0 shrink-0"
                              >
                                <Edit2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                              </Button>
                            </div>
                            <div className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                              {formatDateTime(i.created_at)}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell text-xs sm:text-sm">
                            <div className="flex items-center gap-2">
                              <span className="truncate">{i.area}</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openInMaps(i.latitude, i.longitude)}
                                className="h-5 w-5 sm:h-6 sm:w-6 p-0 shrink-0"
                              >
                                <MapPin className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                              </Button>
                            </div>
                            <div className="text-[10px] sm:text-xs text-muted-foreground">{i.city}</div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="bg-muted/50 rounded-lg p-2 space-y-1.5">
                              <div className="flex items-center gap-2">
                                <div className="h-5 w-5 sm:h-6 sm:w-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] sm:text-xs font-semibold">
                                  {(i.reporter_name || "A")[0].toUpperCase()}
                                </div>
                                <div className="text-xs sm:text-sm font-medium text-foreground truncate">{i.reporter_name || "Anonymous"}</div>
                              </div>
                              {i.reporter_contact && (
                                <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-muted-foreground">
                                  <Phone className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                  <span className="truncate">{i.reporter_contact}</span>
                                </div>
                              )}
                              {i.reporter_name && (
                          <div className="text-[10px] sm:text-xs text-muted-foreground">
                            {i.reporter_name.includes('@') ? i.reporter_name : 'User'}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs sm:text-sm text-muted-foreground">{i.department}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-0.5">
                        {[1,2,3,4,5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3 w-3 sm:h-4 sm:w-4 ${
                              star <= (i.rating || 3)
                                ? "fill-gold text-gold"
                                : "text-muted-foreground/40"
                            }`}
                          />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-1 text-xs sm:text-sm">
                        <Heart className="h-3 w-3 sm:h-4 sm:w-4 text-red-500" />
                        <span>{i.likes || 0}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-1 text-xs sm:text-sm">
                        <MessageCircle className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                        <span>{i.comment_count || 0}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select value={i.status} onValueChange={(v) => updateStatus(i.id, v)}>
                        <SelectTrigger className={`w-[100px] sm:w-[120px] md:w-[140px] h-7 sm:h-8 text-[10px] sm:text-xs ${statusTone[i.status]}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDetailsModal(i)}
                          className="h-7 sm:h-8 px-2 text-[10px] sm:text-xs"
                        >
                          View
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => deleteReport(i.id)}
                          className="h-7 sm:h-8 w-7 sm:w-8 p-0"
                        >
                          <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}

        {/* Messages Tab Content */}
        {activeTab === "messages" && (
          <div className="lg:col-span-12 bg-card border border-border rounded-xl overflow-hidden shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-3 min-h-[500px] sm:min-h-[600px] md:min-h-[700px]">
              {/* Conversations List */}
              <div className="lg:col-span-1 border-r border-border flex flex-col">
                <div className="p-3 sm:p-4 border-b border-border bg-gradient-to-r from-primary/10 to-gold/10 shrink-0">
                  <div className="flex items-center justify-between mb-2 sm:mb-3">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                      <h2 className="font-semibold text-foreground text-sm sm:text-base">Conversations</h2>
                    </div>
                    <Badge variant="outline" className="text-[10px] sm:text-xs">
                      {conversations.length}
                    </Badge>
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search conversations..."
                      value={messageSearch}
                      onChange={(e) => setMessageSearch(e.target.value)}
                      className="pl-9 text-xs sm:text-sm"
                    />
                  </div>
                </div>
                
                <div className="flex-1 overflow-y-auto">
                  {conversations.filter(c => 
                    c.userName.toLowerCase().includes(messageSearch.toLowerCase()) ||
                    c.lastMessage.toLowerCase().includes(messageSearch.toLowerCase())
                  ).length === 0 ? (
                    <div className="text-center py-8 sm:py-12 text-muted-foreground text-xs sm:text-sm">
                      No conversations yet
                    </div>
                  ) : (
                    conversations.filter(c => 
                      c.userName.toLowerCase().includes(messageSearch.toLowerCase()) ||
                      c.lastMessage.toLowerCase().includes(messageSearch.toLowerCase())
                    ).map((conv) => (
                      <div
                        key={conv.userId}
                        className={`border-b border-border hover:bg-muted/50 transition ${
                          selectedConversation === conv.userId ? 'bg-primary/10 border-l-4 border-l-primary' : ''
                        } ${conv.unreadCount > 0 ? 'bg-gold/5' : ''}`}
                      >
                        <button
                          onClick={() => setSelectedConversation(conv.userId)}
                          className="w-full p-3 sm:p-4 text-left"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <User className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                                <span className={`font-medium text-foreground text-xs sm:text-sm truncate ${conv.unreadCount > 0 ? 'text-primary' : ''}`}>
                                  {conv.userName}
                                </span>
                              </div>
                              <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 truncate">
                                {conv.lastMessage}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              {conv.unreadCount > 0 && (
                                <Badge className="bg-primary text-primary-foreground text-[10px] h-4 sm:h-5 min-w-[18px] sm:min-w-[20px] flex items-center justify-center">
                                  {conv.unreadCount}
                                </Badge>
                              )}
                              <span className="text-[9px] sm:text-[10px] text-muted-foreground">
                                {formatDateShort(conv.lastMessageTime)}
                              </span>
                            </div>
                          </div>
                        </button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); deleteConversation(conv.userId); }}
                          className="w-full border-t border-border/50 rounded-none h-7 sm:h-8 text-destructive hover:bg-destructive/10 text-[10px] sm:text-xs"
                        >
                          <Trash2 className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1" />
                          Delete
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Chat Window */}
              <div className="lg:col-span-2 flex flex-col h-full">
                <div className="p-3 sm:p-4 border-b border-border bg-gradient-to-r from-primary/10 to-gold/10 shrink-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-gradient-to-br from-gold/20 to-gold/10 flex items-center justify-center border border-gold/30">
                        <Shield className="h-4 w-4 sm:h-5 sm:w-5 text-gold" />
                      </div>
                      <div>
                        <div className="font-semibold text-foreground text-sm sm:text-base">
                          {selectedConversation 
                            ? conversations.find(c => c.userId === selectedConversation)?.userName || "User"
                            : "Select a conversation"
                          }
                        </div>
                        <div className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1">
                          <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-success" />
                          User chat
                        </div>
                      </div>
                    </div>
                    {selectedConversation && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteConversation(selectedConversation)}
                        className="h-7 sm:h-8 text-[10px] sm:text-xs"
                      >
                        <Trash2 className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1" />
                        Delete
                      </Button>
                    )}
                  </div>
                </div>

                <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4 smooth-scroll bg-gradient-to-b from-background to-secondary/5">
                  {chatMessages.length === 0 ? (
                    <div className="text-center py-12 sm:py-16 text-muted-foreground">
                      <MessageCircle className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 opacity-50" />
                      <p className="text-xs sm:text-sm">No messages yet</p>
                      <p className="text-[10px] sm:text-xs mt-1">Select a conversation to start messaging</p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => {
                      const isOwn = msg.sender_id === "admin";
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                        >
                          <div className="max-w-[85%] sm:max-w-[75%]">
                            <div className="flex items-center gap-2 mb-1">
                              {msg.is_admin && !isOwn && (
                                <Badge variant="outline" className="text-[9px] sm:text-[10px] border-gold/30 text-gold">
                                  <Shield className="h-2 w-2 sm:h-2.5 sm:w-2.5 mr-1" />
                                  Admin
                                </Badge>
                              )}
                              <span className="text-[10px] sm:text-xs text-muted-foreground">
                                {msg.sender_name}
                              </span>
                            </div>
                            <div
                              className={`rounded-xl sm:rounded-2xl px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm ${
                                isOwn
                                  ? 'bg-gradient-to-br from-primary to-primary/90 text-primary-foreground shadow-md'
                                  : 'bg-gradient-to-br from-secondary/80 to-secondary/60 text-secondary-foreground border border-border/50 shadow-sm'
                              }`}
                            >
                              <div className="whitespace-pre-line leading-relaxed">{msg.message}</div>
                            </div>
                            <div className="flex items-center gap-1 mt-1 text-[9px] sm:text-[10px] text-muted-foreground">
                              <Clock className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                              {formatTime(msg.created_at)}
                              {msg.read && isOwn && <CheckCheck className="h-2 w-2 sm:h-2.5 sm:w-2.5 text-success" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-3 sm:p-4 border-t border-border bg-gradient-to-r from-background to-secondary/10 shrink-0">
                  <div className="flex gap-2 sm:gap-3">
                    <Textarea
                      value={newChatMessage}
                      onChange={(e) => setNewChatMessage(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendChatMessage())}
                      placeholder={!selectedConversation ? "Select a conversation to start messaging" : "Type your message..."}
                      disabled={!selectedConversation}
                      className="flex-1 text-xs sm:text-sm min-h-[50px] sm:min-h-[60px] max-h-[100px] sm:max-h-[120px] resize-none border-primary/30 focus:border-primary"
                      rows={1}
                    />
                    <Button
                      size="icon"
                      onClick={sendChatMessage}
                      disabled={!newChatMessage.trim() || !selectedConversation}
                      className="bg-primary hover:bg-primary/90 h-10 w-10 sm:h-12 sm:w-12 shadow-md shrink-0"
                    >
                      <Send className="h-4 w-4 sm:h-5 sm:w-5" />
                    </Button>
                  </div>
                  <div className="text-[9px] sm:text-[10px] text-muted-foreground mt-2">
                    Press Enter to send, Shift+Enter for new line
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Photo Zoom Modal */}
      <Dialog open={photoModalOpen} onOpenChange={closePhotoModal}>
        <DialogContent className="max-w-4xl w-full max-h-[90vh] bg-black border-0 p-0">
          <div className="relative w-full h-[60vh] sm:h-[70vh] md:h-[80vh] flex items-center justify-center bg-black">
            <Button
              onClick={closePhotoModal}
              className="absolute top-2 sm:top-4 right-2 sm:right-4 z-10 bg-white/10 hover:bg-white/20 text-white"
              size="icon"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
              <Button
                onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
                className="bg-white/10 hover:bg-white/20 text-white h-8 w-8 sm:h-10 sm:w-10"
                size="icon"
              >
                <ZoomOut className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <span className="bg-white/10 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded text-xs sm:text-sm">{Math.round(zoomLevel * 100)}%</span>
              <Button
                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
                className="bg-white/10 hover:bg-white/20 text-white h-8 w-8 sm:h-10 sm:w-10"
                size="icon"
              >
                <ZoomIn className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </div>
            {currentPhoto && (
              <img
                src={currentPhoto}
                alt="Full screen"
                className="max-w-full max-h-full object-contain transition-transform duration-200"
                style={{ transform: `scale(${zoomLevel})` }}
                onClick={() => setZoomLevel(zoomLevel === 1 ? 2 : 1)}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Description Edit Modal */}
      <Dialog open={editModalOpen} onOpenChange={closeEditModal}>
        <DialogContent className="max-w-lg w-full mx-4">
          <div className="space-y-4">
            <div>
              <h3 className="text-base sm:text-lg font-semibold">Edit Description</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">Update the complaint description</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Description</Label>
              <Textarea
                value={editedDescription}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditedDescription(e.target.value)}
                placeholder="Enter description..."
                rows={4}
                maxLength={1000}
                className="text-sm"
              />
              <div className="text-[10px] sm:text-xs text-muted-foreground text-right">
                {editedDescription.length}/1000
              </div>
            </div>
            <div className="flex gap-2 justify-end flex-wrap">
              <Button variant="destructive" onClick={deleteDescription} className="text-xs sm:text-sm">
                Delete
              </Button>
              <Button variant="outline" onClick={closeEditModal} className="text-xs sm:text-sm">
                Cancel
              </Button>
              <Button onClick={saveDescription} className="text-xs sm:text-sm">
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Complaint Details Modal */}
      <Dialog open={detailsModalOpen} onOpenChange={closeDetailsModal}>
        <DialogContent className="max-w-2xl w-full max-h-[90vh] overflow-y-auto mx-4">
          {selectedIssue && (
            <div className="space-y-4 sm:space-y-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg sm:text-xl font-semibold">Complaint Details</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">ID: {selectedIssue.id}</p>
                </div>
                <Badge className={getStatusBadgeClass(selectedIssue.status)}>
                  {selectedIssue.status.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>

              {/* Photo */}
              {selectedIssue.photo_url && (
                <div>
                  <Label className="text-sm sm:text-base font-medium">Photo</Label>
                  <div className="mt-2">
                    <img
                      src={selectedIssue.photo_url}
                      alt="Complaint"
                      className="w-full h-48 sm:h-64 object-cover rounded-lg cursor-pointer hover:opacity-90 transition"
                      onClick={() => openPhotoModal(selectedIssue.photo_url)}
                    />
                  </div>
                </div>
              )}

              {/* Category & Department */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <Label className="text-sm sm:text-base font-medium">Category</Label>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full" style={{ background: categoryInfo(selectedIssue.category).color }} />
                    <span className="text-xs sm:text-sm">{categoryInfo(selectedIssue.category).label}</span>
                  </div>
                </div>
                <div>
                  <Label className="text-sm sm:text-base font-medium">Department</Label>
                  <div className="mt-2 text-xs sm:text-sm">{selectedIssue.department}</div>
                </div>
              </div>

              {/* Description */}
              <div>
                <Label className="text-sm sm:text-base font-medium">Description</Label>
                <div className="mt-2 p-3 bg-muted/50 rounded-lg text-xs sm:text-sm">
                  {selectedIssue.description || "No description"}
                </div>
              </div>

              {/* Location */}
              <div>
                <Label className="text-sm sm:text-base font-medium">Location</Label>
                <div className="mt-2 space-y-2">
                  <div className="text-xs sm:text-sm">{selectedIssue.area}, {selectedIssue.city}</div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground">
                    Lat: {selectedIssue.latitude}, Lng: {selectedIssue.longitude}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openInMaps(selectedIssue.latitude, selectedIssue.longitude)}
                    className="mt-2 text-xs sm:text-sm h-8 sm:h-9"
                  >
                    <MapPin className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                    Open in Google Maps
                  </Button>
                </div>
              </div>

              {/* User Information */}
              <div>
                <Label className="text-sm sm:text-base font-medium">User Information</Label>
                <div className="mt-2 p-3 sm:p-4 bg-muted/50 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs sm:text-sm">
                      {(selectedIssue.reporter_name || "A")[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="font-medium text-xs sm:text-sm">{selectedIssue.reporter_name || "Anonymous"}</div>
                      {selectedIssue.reporter_contact && (
                        <div className="text-[10px] sm:text-xs text-muted-foreground">{selectedIssue.reporter_contact}</div>
                      )}
                    </div>
                  </div>
                  {selectedIssue.reporter_contact && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => callDepartment(selectedIssue.reporter_contact)}
                      className="mt-2 text-xs sm:text-sm h-8 sm:h-9"
                    >
                      <Phone className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                      Call User
                    </Button>
                  )}
                </div>
              </div>

              {/* Rating */}
              <div>
                <Label className="text-sm sm:text-base font-medium">Severity Rating</Label>
                <div className="mt-2 flex items-center gap-0.5 sm:gap-1">
                  {[1,2,3,4,5].map((star) => (
                    <Star
                      key={star}
                      className={`h-4 w-4 sm:h-5 sm:w-5 ${
                        star <= (selectedIssue.rating || 3)
                          ? "fill-gold text-gold"
                          : "text-muted-foreground/40"
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-xs sm:text-sm text-muted-foreground">
                    ({selectedIssue.rating || 3}/5)
                  </span>
                </div>
              </div>

              {/* Timestamps */}
              <div>
                <Label className="text-sm sm:text-base font-medium">Timestamps</Label>
                <div className="mt-2 space-y-1 text-[10px] sm:text-sm text-muted-foreground">
                  <div>Created: {formatDateTime(selectedIssue.created_at)}</div>
                  <div>Updated: {formatDateTime(selectedIssue.updated_at)}</div>
                </div>
              </div>

              {/* Comments Section */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-sm sm:text-base font-medium">Comments ({comments[selectedIssue.id]?.length || 0})</Label>
                  {comments[selectedIssue.id]?.length > 0 && (
                    <Badge variant="outline" className="text-xs">
                      {comments[selectedIssue.id].length} comments
                    </Badge>
                  )}
                </div>
                <div className="mt-2 space-y-3">
                  {comments[selectedIssue.id]?.length > 0 ? (
                    <div className="max-h-80 overflow-y-auto space-y-3 pr-2 smooth-scroll bg-muted/30 rounded-lg p-3">
                      {comments[selectedIssue.id].map((comment: any) => (
                        <div key={comment.id} className="bg-card border border-border rounded-lg p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-primary-foreground font-semibold text-sm">
                                {(comment.author_name || "U")[0].toUpperCase()}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-foreground">{comment.author_name || "Anonymous"}</div>
                                <div className="text-xs text-muted-foreground">
                                  {formatDateTime(comment.created_at)}
                                </div>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setReplyingTo(comment.id)}
                              className="h-7 w-7 p-0 text-primary hover:bg-primary/10"
                              title="Reply"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          <div className="mt-2 text-sm text-foreground/90 leading-relaxed">{comment.message}</div>
                          
                          {/* Replies */}
                          {comment.replies && Object.keys(comment.replies).length > 0 && (
                            <div className="mt-3 ml-4 space-y-2 border-l-2 border-primary/30 pl-3">
                              {Object.entries(comment.replies).map(([replyId, reply]: [string, any]) => (
                                <div key={replyId} className="bg-gradient-to-br from-gold/10 to-gold/5 border border-gold/20 rounded p-2">
                                  <div className="flex items-center gap-2 mb-1">
                                    <div className="h-6 w-6 rounded-full bg-gradient-to-br from-gold to-gold/70 flex items-center justify-center text-gold-foreground text-[10px] font-semibold">
                                      A
                                    </div>
                                    <div className="text-xs font-medium text-foreground">{reply.author_name}</div>
                                    <div className="text-[10px] text-muted-foreground">
                                      {formatDateTime(reply.created_at)}
                                    </div>
                                  </div>
                                  <div className="text-xs text-foreground/90 leading-relaxed">{reply.message}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 bg-muted/30 rounded-lg">
                      <MessageCircle className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
                      <p className="text-sm text-muted-foreground">No comments yet</p>
                      <p className="text-xs text-muted-foreground mt-1">Be the first to comment</p>
                    </div>
                  )}
                  
                  {/* Reply Input */}
                  <div className="flex gap-2 mt-3">
                    <div className="flex-1">
                      <Textarea
                        rows={2}
                        placeholder={replyingTo ? "Reply to comment..." : "Add a comment..."}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="text-sm resize-none"
                      />
                      {replyingTo && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setReplyingTo(null); setReplyText(""); }}
                          className="mt-1 text-xs h-6"
                        >
                          Cancel reply
                        </Button>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => postReply(replyingTo)}
                      className="h-9 sm:h-10 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5 mr-1" />
                      Send
                    </Button>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => openEditModal(selectedIssue)}
                  className="flex-1 text-xs sm:text-sm h-9 sm:h-10"
                >
                  <Edit2 className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                  Edit Description
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    deleteReport(selectedIssue.id);
                    closeDetailsModal();
                  }}
                  className="flex-1 text-xs sm:text-sm h-9 sm:h-10"
                >
                  <Trash2 className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                  Delete Complaint
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
    </div>
  );
}





