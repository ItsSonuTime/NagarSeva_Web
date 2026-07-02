import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { db, auth } from "@/integrations/firebase/client";
import { ref as dbRef, push, serverTimestamp as dbServerTimestamp, onValue, update, remove } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, INDIAN_CITIES, departmentFor } from "@/lib/civic";
import { toast } from "sonner";
import { MapPin, Loader2, CheckCircle2, AlertCircle, Camera, Phone, User, Mail, RefreshCw, X, Heart, MessageCircle, Send } from "lucide-react";
import { z } from "zod";
import { DescriptionGenerator } from "@/components/DescriptionGenerator";

export const Route = createFileRoute("/report")({
  head: () => ({ meta: [{ title: "Report an Issue — NagarSeva" }, { name: "description", content: "Submit a civic issue with photo, location, and category." }] }),
  component: ReportPage,
});

const schema = z.object({
  category: z.enum(["pothole","garbage","streetlight","water_leak","sewage","traffic","other"]),
  description: z.string().trim().min(10, "Describe the issue (min 10 chars)").max(1000),
  area: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  reporter_name: z.string().trim().min(3, "Name must be at least 3 characters").max(120),
  reporter_contact: z.string().trim().min(10, "Contact must be at least 10 characters").max(120).regex(/^[0-9]{10}$/, "Contact must be a valid 10-digit phone number"),
  reporter_alt_contact: z.string().trim().max(120).optional().or(z.literal("")),
  reporter_email: z.string().trim().email("Invalid email format").max(120),
});

function ReportPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [form, setForm] = useState({
    category: "pothole",
    description: "",
    area: "",
    city: "Delhi",
    reporter_name: "",
    reporter_contact: "",
    reporter_alt_contact: "",
    reporter_email: "",
  });
  const [address, setAddress] = useState("");
  const [userReports, setUserReports] = useState<any[]>([]);
  const [comments, setComments] = useState<Record<string, any>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [likedReports, setLikedReports] = useState<Set<string>>(new Set());

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      // Auto-populate form with user data if available
      if (currentUser) {
        setForm(prev => ({
          ...prev,
          reporter_name: currentUser.displayName || prev.reporter_name,
          reporter_email: currentUser.email || prev.reporter_email,
        }));
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch user's reports
  useEffect(() => {
    if (!user) return;

    const issuesRef = dbRef(db, "issues");
    const unsubscribe = onValue(issuesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const issuesArray = Object.entries(data)
          .map(([key, value]) => ({
            id: key,
            ...(value as any),
          }))
          .filter((issue) => issue.reporter_name === user.displayName || issue.reporter_contact === user.email)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setUserReports(issuesArray);
        
        // Fetch comments for each report
        issuesArray.forEach((report) => {
          const commentsRef = dbRef(db, `comments/${report.id}`);
          onValue(commentsRef, (commentSnapshot) => {
            const commentData = commentSnapshot.val();
            if (commentData) {
              const commentsArray = Object.entries(commentData).map(([key, value]) => ({
                id: key,
                ...(value as any),
              })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              setComments(prev => ({ ...prev, [report.id]: commentsArray }));
            } else {
              setComments(prev => ({ ...prev, [report.id]: [] }));
            }
          });
        });
      } else {
        setUserReports([]);
      }
    });

    return () => unsubscribe();
  }, [user]);

  // Helper function to toggle like
  const toggleLike = async (reportId: string, currentLikes: number = 0) => {
    if (!user) {
      toast.error("Please login to like reports");
      return;
    }

    const isLiked = likedReports.has(reportId);
    const newLikes = isLiked ? currentLikes - 1 : currentLikes + 1;
    
    try {
      await update(dbRef(db, `issues/${reportId}`), {
        likes: newLikes,
        updated_at: dbServerTimestamp(),
      });
      
      // Update local state
      const newLikedReports = new Set(likedReports);
      if (isLiked) {
        newLikedReports.delete(reportId);
      } else {
        newLikedReports.add(reportId);
      }
      setLikedReports(newLikedReports);
      
      toast.success(isLiked ? "Like removed" : "Report liked");
    } catch (error) {
      toast.error("Failed to update like");
    }
  };

  // Helper function to add comment
  const addComment = async (reportId: string) => {
    if (!user) {
      toast.error("Please login to comment");
      return;
    }

    const commentText = newComment[reportId]?.trim();
    if (!commentText) {
      toast.error("Please enter a comment");
      return;
    }

    try {
      await push(dbRef(db, `comments/${reportId}`), {
        text: commentText,
        user_name: user.displayName || "Anonymous",
        user_email: user.email || "",
        created_at: dbServerTimestamp(),
      });
      
      setNewComment(prev => ({ ...prev, [reportId]: "" }));
      toast.success("Comment added");
    } catch (error) {
      toast.error("Failed to add comment");
    }
  };

  // Helper function to delete comment
  const deleteComment = async (reportId: string, commentId: string) => {
    if (!user) return;
    
    try {
      await remove(dbRef(db, `comments/${reportId}/${commentId}`));
      toast.success("Comment deleted");
    } catch (error) {
      toast.error("Failed to delete comment");
    }
  };

  function captureLocation() {
    if (!navigator.geolocation) return toast.error("Geolocation not supported");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setLocating(false);
        toast.success("Location captured");
        
        // Reverse geocode to get address
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
          const data = await response.json();
          if (data.display_name) {
            setAddress(data.display_name);
            // Auto-fill area from address
            const parts = data.display_name.split(',');
            if (parts.length > 0) {
              setForm(prev => ({ ...prev, area: parts[0].trim() }));
            }
          }
        } catch (err) {
          console.error("Reverse geocoding failed:", err);
        }
      },
      () => { setLocating(false); toast.error("Could not get location — enter manually"); },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return toast.error("Please login to submit a report");
    if (!coords) return toast.error("Please capture or enter coordinates");
    if (!photo) return toast.error("Please upload a photo of the issue");
    
    const parsed = schema.safeParse({ 
      ...form, 
      latitude: coords.lat, 
      longitude: coords.lng,
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0].message);

    setSubmitting(true);
    try {
      let photo_url: string | null = null;
      if (photo) {
        // Convert photo to base64 string
        photo_url = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(photo);
        });
      }

      console.log("Inserting issue:", { ...parsed.data, photo_url: photo_url ? 'photo attached' : null, department: departmentFor(parsed.data.category) });
      await push(dbRef(db, "issues"), {
        ...parsed.data,
        reporter_name: form.reporter_name,
        reporter_contact: form.reporter_contact,
        reporter_alt_contact: form.reporter_alt_contact,
        reporter_email: form.reporter_email,
        photo_url,
        department: departmentFor(parsed.data.category),
        status: "reported",
        likes: 0,
        created_at: dbServerTimestamp(),
        updated_at: dbServerTimestamp(),
      });
      
      toast.success("Report submitted — routed to " + departmentFor(parsed.data.category));
      // Reset form
      setForm({
        category: "pothole",
        description: "",
        area: "",
        city: "Delhi",
        reporter_name: user?.displayName || "",
        reporter_contact: "",
        reporter_alt_contact: "",
        reporter_email: user?.email || "",
      });
      setCoords(null);
      setPhoto(null);
      setAddress("");
    } catch (err) {
      console.error("Submission error:", err);
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container mx-auto px-3 sm:px-4 md:px-6 py-6 md:py-8 lg:py-12 max-w-3xl">
      <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Citizen submission</div>
      <h1 className="mt-2 font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-foreground">Report a Civic Issue</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl text-xs sm:text-sm md:text-base">Your report goes straight into the public registry and routes automatically to the responsible department.</p>
      <div className="gold-rule mt-4 sm:mt-6 mb-6 sm:mb-8" />

      {!user && (
        <div className="bg-warning/10 border border-warning/30 rounded-xl p-4 sm:p-6 mb-6 sm:mb-8">
          <div className="flex items-start gap-2 sm:gap-3">
            <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-warning mt-0.5" />
            <div>
              <h3 className="font-semibold text-foreground text-sm sm:text-base">Login Required</h3>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">You must be logged in to submit reports and track their status.</p>
              <div className="flex gap-2 sm:gap-3 mt-2 sm:mt-3">
                <Button asChild size="sm">
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/signup">Create Account</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className={`space-y-4 sm:space-y-6 bg-card border border-border rounded-xl p-4 sm:p-6 md:p-8 ${!user ? 'opacity-50 pointer-events-none' : ''}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-5">
          <div className="space-y-1.5 sm:space-y-2">
            <Label className="text-xs sm:text-sm">Category *</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="text-[10px] sm:text-xs text-muted-foreground">Routes to: <span className="font-medium text-primary">{departmentFor(form.category)}</span></div>
          </div>
          <div className="space-y-1.5 sm:space-y-2">
            <Label className="text-xs sm:text-sm">City *</Label>
            <Select value={form.city} onValueChange={(v) => setForm({ ...form, city: v })}>
              <SelectTrigger className="text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>{INDIAN_CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5 sm:space-y-2">
          <Label className="text-xs sm:text-sm">Area / Locality *</Label>
          <Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Connaught Place" maxLength={120} className="text-sm" />
        </div>

        <div className="space-y-1.5 sm:space-y-2">
          <Label className="text-xs sm:text-sm">Description *</Label>
          <DescriptionGenerator
            category={form.category}
            area={form.area}
            city={form.city}
            onGenerated={(description) => setForm({ ...form, description })}
          />
          <Textarea 
            value={form.description} 
            onChange={(e) => setForm({ ...form, description: e.target.value })} 
            placeholder="Describe the issue with location landmarks…" 
            rows={4} 
            maxLength={1000} 
            className="text-sm border-primary/30 focus:border-primary"
          />
        </div>


        {/* Location Section */}
        <div className="space-y-3 sm:space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
            <h3 className="text-xs sm:text-sm font-semibold text-foreground">Location Details</h3>
          </div>
          <div className="space-y-2 sm:space-y-3 pl-6 sm:pl-7">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <Button type="button" variant="outline" onClick={captureLocation} disabled={locating} size="sm" className="text-xs sm:text-sm h-8 sm:h-9">
                {locating ? <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 mr-2 animate-spin" /> : <RefreshCw className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />}
                {coords ? "Refresh Location" : "Auto-detect Location"}
              </Button>
              {coords && (
                <div className="text-[10px] sm:text-sm text-success inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4" /> Location captured
                </div>
              )}
            </div>
            {address && (
              <div className="text-[10px] sm:text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                {address}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] sm:text-xs">Latitude</Label>
                <Input type="number" step="any" placeholder="Latitude" value={coords?.lat ?? ""} onChange={(e) => setCoords({ lat: parseFloat(e.target.value) || 0, lng: coords?.lng ?? 0 })} className="text-sm" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] sm:text-xs">Longitude</Label>
                <Input type="number" step="any" placeholder="Longitude" value={coords?.lng ?? ""} onChange={(e) => setCoords({ lat: coords?.lat ?? 0, lng: parseFloat(e.target.value) || 0 })} className="text-sm" />
              </div>
            </div>
          </div>
        </div>

        {/* Photo Section */}
        <div className="space-y-3 sm:space-y-4">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
            <h3 className="text-xs sm:text-sm font-semibold text-foreground">Photo Evidence *</h3>
            <span className="text-[10px] sm:text-xs text-muted-foreground">(Required)</span>
          </div>
          <div className="space-y-2 sm:space-y-3 pl-6 sm:pl-7">
            {photo ? (
              <div className="relative inline-block">
                <img src={URL.createObjectURL(photo)} alt="Preview" className="h-36 sm:h-48 w-auto object-cover rounded-lg border border-border" />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 h-7 w-7 sm:h-8 sm:w-8"
                  onClick={() => setPhoto(null)}
                >
                  <X className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
                <div className="text-[10px] sm:text-xs text-success mt-2 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4" /> Photo uploaded
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center p-6 sm:p-8 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/40 transition hover:bg-muted/30">
                <Camera className="h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground mb-2" />
                <span className="text-xs sm:text-sm text-muted-foreground text-center">Click to upload a photo of the issue *</span>
                <span className="text-[10px] sm:text-xs text-muted-foreground mt-1">Photo is required for submission</span>
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    // Compress image if needed
                    if (file.size > 2 * 1024 * 1024) {
                      toast.error("Image too large. Please use an image under 2MB.");
                      return;
                    }
                    setPhoto(file);
                  }
                }} />
              </label>
            )}
          </div>
        </div>

        {/* Reporter Information Section */}
        <div className="space-y-3 sm:space-y-4 pt-3 sm:pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
            <h3 className="text-xs sm:text-sm font-semibold text-foreground">Your Information</h3>
          </div>
          <div className="space-y-2 sm:space-y-3 pl-6 sm:pl-7">
            <div className="space-y-1">
              <Label className="text-[10px] sm:text-xs">Full Name *</Label>
              <Input value={form.reporter_name} onChange={(e) => setForm({ ...form, reporter_name: e.target.value })} placeholder="Enter your full name" maxLength={120} className="text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] sm:text-xs">Contact Number *</Label>
              <Input value={form.reporter_contact} onChange={(e) => setForm({ ...form, reporter_contact: e.target.value })} placeholder="10-digit mobile number" maxLength={10} type="tel" className="text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] sm:text-xs">Alternative Contact (Optional)</Label>
              <Input value={form.reporter_alt_contact} onChange={(e) => setForm({ ...form, reporter_alt_contact: e.target.value })} placeholder="Alternative mobile number" maxLength={10} type="tel" className="text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] sm:text-xs">Email Address *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                <Input value={form.reporter_email} onChange={(e) => setForm({ ...form, reporter_email: e.target.value })} placeholder="your@email.com" maxLength={120} type="email" className="pl-9 sm:pl-10 text-sm" />
              </div>
            </div>
          </div>
        </div>

        <Button type="submit" disabled={submitting} size="lg" className="w-full bg-primary text-primary-foreground h-10 sm:h-12 text-sm sm:text-base">
          {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
          Submit Report
        </Button>
      </form>

      {/* User's Reports Status */}
      {user && userReports.length > 0 && (
        <div className="mt-6 sm:mt-8">
          <h2 className="font-display text-xl sm:text-2xl text-foreground mb-3 sm:mb-4">Your Reports Status</h2>
          <div className="space-y-3 sm:space-y-4">
            {userReports.map((report) => (
              <div key={report.id} className="bg-card border border-border rounded-lg p-3 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                  {report.photo_url && (
                    <img src={report.photo_url} alt="Issue" className="h-16 w-16 sm:h-20 sm:w-20 object-cover rounded-lg" />
                  )}
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-xs sm:text-sm font-medium text-foreground capitalize">{report.category}</span>
                      <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium ${
                        report.status === 'reported' ? 'bg-warning/20 text-warning' :
                        report.status === 'in_progress' ? 'bg-primary/10 text-primary' :
                        'bg-success/15 text-success'
                      }`}>
                        {report.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">{report.description}</p>
                    <div className="text-[10px] sm:text-xs text-muted-foreground mt-2">
                      {report.area}, {report.city} • {new Date(report.created_at).toLocaleDateString()}
                    </div>
                    {/* Status Timeline */}
                    <div className="mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-border">
                      <div className="flex items-center gap-2 text-[10px] sm:text-xs">
                        <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-success" />
                        <span className="text-muted-foreground">Submitted: {new Date(report.created_at).toLocaleString()}</span>
                      </div>
                      {report.status !== 'reported' && (
                        <div className="flex items-center gap-2 text-[10px] sm:text-xs mt-1">
                          <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-primary" />
                          <span className="text-muted-foreground">Updated: {new Date(report.updated_at).toLocaleString()}</span>
                        </div>
                      )}

                      {/* Like and Comment Actions */}
                      <div className="flex items-center gap-3 mt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className={`h-7 sm:h-8 px-2 ${likedReports.has(report.id) ? 'text-red-500' : 'text-muted-foreground'}`}
                          onClick={() => toggleLike(report.id, report.likes || 0)}
                        >
                          <Heart className={`h-3 w-3 sm:h-4 sm:w-4 mr-1 ${likedReports.has(report.id) ? 'fill-current' : ''}`} />
                          <span className="text-[10px] sm:text-xs">{report.likes || 0}</span>
                        </Button>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <MessageCircle className="h-3 w-3 sm:h-4 sm:w-4" />
                          <span className="text-[10px] sm:text-xs">{comments[report.id]?.length || 0}</span>
                        </div>
                      </div>

                      {/* Comments Section */}
                      <div className="mt-3 space-y-2">
                        {/* Add Comment Input */}
                        <div className="flex gap-2">
                          <Input
                            placeholder="Add a comment..."
                            value={newComment[report.id] || ""}
                            onChange={(e) => setNewComment(prev => ({ ...prev, [report.id]: e.target.value }))}
                            className="flex-1 h-8 text-[10px] sm:text-xs"
                            onKeyPress={(e) => e.key === 'Enter' && addComment(report.id)}
                          />
                          <Button
                            size="sm"
                            className="h-8 px-2"
                            onClick={() => addComment(report.id)}
                          >
                            <Send className="h-3 w-3" />
                          </Button>
                        </div>

                        {/* Display Comments */}
                        {comments[report.id] && comments[report.id].length > 0 && (
                          <div className="space-y-2 max-h-32 overflow-y-auto">
                            {comments[report.id].map((comment: any) => (
                              <div key={comment.id} className="bg-muted/50 rounded p-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] sm:text-xs font-medium">{comment.user_name}</span>
                                      <span className="text-[8px] sm:text-[10px] text-muted-foreground">
                                        {new Date(comment.created_at).toLocaleDateString()}
                                      </span>
                                    </div>
                                    <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">{comment.text}</p>
                                  </div>
                                  {user && (comment.user_email === user.email) && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                                      onClick={() => deleteComment(report.id, comment.id)}
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground">
                    <div className="text-right">Department</div>
                    <div className="text-xs sm:text-sm font-medium text-foreground">{report.department}</div>
                    {/* Call Department Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 h-7 sm:h-8 px-2 text-[10px] sm:text-xs"
                      onClick={() => window.location.href = `tel:${getDepartmentPhone(report.category)}`}
                    >
                      <Phone className="h-3 w-3 sm:h-3 sm:w-3 mr-1" />
                      Call
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper function to get department phone number
function getDepartmentPhone(category: string): string {
  const phoneMap: Record<string, string> = {
    pothole: "18001802468",
    garbage: "18001802468",
    streetlight: "1912",
    water_leak: "18001802468",
    sewage: "18001802468",
    traffic: "1073",
    other: "18001802468",
  };
  return phoneMap[category] || "18001802468";
}
