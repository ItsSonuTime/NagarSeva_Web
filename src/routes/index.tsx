import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { db, auth } from "@/integrations/firebase/client";
import { ref as dbRef, onValue } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { MapPin, Megaphone, Building2, ShieldCheck, ArrowRight, Activity, Phone } from "lucide-react";
import { IssueMap, type IssuePoint } from "@/components/IssueMap";
import { CATEGORIES } from "@/lib/civic";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NagarSeva — Civic Issue Registry for Indian Cities" },
      { name: "description", content: "Report civic issues and track resolution across Indian cities with a live heatmap." },
    ],
  }),
  component: Home,
});

function Home() {
  const [issues, setIssues] = useState<any[]>([]);
  const [uid, setUid] = useState<string | null>(null);

  useEffect(() => {
    const issuesRef = dbRef(db, "issues");
    const unsubscribe = onValue(issuesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const issuesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        }));
        setIssues(issuesArray.slice(0, 500));
      } else {
        setIssues([]);
      }
    }, (error) => {
      console.error("Error fetching issues:", error);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? null);
    });
    return () => unsubscribe();
  }, []);

  const callDepartment = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const stats = [
    { label: "Reports filed", value: issues.length },
    { label: "Cities covered", value: new Set(issues.map((i) => i.city)).size },
    { label: "Resolved", value: issues.filter((i) => i.status === "resolved").length },
    { label: "In progress", value: issues.filter((i) => i.status === "in_progress").length },
  ];

  return (
    <>
      {/* Hero */}
      <section className="container mx-auto px-6 py-16 md:py-24 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Citizen · Civic · Accountable
          </div>
          <h1 className="mt-6 font-display text-5xl md:text-6xl lg:text-7xl text-foreground leading-[1.05]">
            A cleaner city begins<br />with a <span className="italic text-primary">single report.</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-xl">
            NagarSeva is a crowdsourced civic registry that connects every pothole, garbage pile, or broken
            streetlight to the right municipal department — visualised on a live heatmap of Indian cities.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Link to="/report"><Megaphone className="mr-2 h-4 w-4" /> Report an Issue</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/heatmap">Explore Heatmap <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-px bg-border rounded-lg overflow-hidden border border-border">
            {stats.map((s) => (
              <div key={s.label} className="bg-card px-4 py-4">
                <div className="font-display text-3xl text-primary">{s.value}</div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-xl border border-border bg-card p-3 shadow-xl shadow-primary/5">
            <IssueMap issues={issues} mode="both" height="460px" />
            <div className="flex items-center justify-between px-2 pt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><Activity className="h-3.5 w-3.5" /> Live density across India</span>
              <Link to="/heatmap" className="text-primary hover:underline">Open full view →</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="gold-rule container mx-auto" />

      {/* How it works */}
      <section className="container mx-auto px-6 py-20">
        <div className="text-center max-w-2xl mx-auto">
          <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">How it works</div>
          <h2 className="mt-3 font-display text-4xl text-foreground">Three steps. One city. Real accountability.</h2>
        </div>
        <div className="mt-14 grid md:grid-cols-3 gap-6">
          {[
            { icon: Megaphone, title: "Citizens Report", desc: "Snap a photo, choose a category, drop a pin. It takes less than a minute." },
            { icon: MapPin, title: "Heatmap Visualises", desc: "Reports aggregate into a live density map — authorities see the worst-hit zones instantly." },
            { icon: Building2, title: "Departments Act", desc: "Each category is routed automatically to the right municipal body for faster resolution." },
          ].map((s, i) => (
            <div key={s.title} className="relative bg-card border border-border rounded-xl p-7 hover:shadow-lg hover:-translate-y-0.5 transition">
              <div className="absolute -top-3 left-7 bg-gold text-gold-foreground text-xs font-semibold px-2.5 py-1 rounded">0{i + 1}</div>
              <s.icon className="h-7 w-7 text-primary" />
              <div className="font-display text-xl mt-4 text-foreground">{s.title}</div>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="bg-card border-y border-border">
        <div className="container mx-auto px-6 py-20">
          <div className="grid lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4">
              <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Categories</div>
              <h2 className="mt-3 font-display text-4xl text-foreground">Every complaint, routed.</h2>
              <p className="text-muted-foreground mt-4">
                Reports are mapped to the responsible department automatically — eliminating the back-and-forth
                between counters and helpdesks.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 text-sm text-primary">
                <ShieldCheck className="h-4 w-4" /> Backed by transparent status tracking
              </div>
            </div>
            <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3">
              {CATEGORIES.map((c) => (
                <div key={c.value} className="flex items-start gap-3 p-4 rounded-lg border border-border bg-background hover:border-primary/40 transition card-hover">
                  <div className="h-10 w-10 rounded-md flex items-center justify-center" style={{ background: `${c.color}15` }}>
                    <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-foreground">{c.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">→ {c.department}</div>
                    {uid && c.contact && (
                      <div className="mt-2 space-y-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => callDepartment(c.contact!)}
                          className="h-7 px-2 text-xs w-full justify-start"
                        >
                          <Phone className="h-3 w-3 mr-1" />
                          {c.contact}
                        </Button>
                        {c.altContact && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => callDepartment(c.altContact!)}
                            className="h-6 px-2 text-[10px] w-full justify-start text-muted-foreground"
                          >
                            <Phone className="h-2.5 w-2.5 mr-1" />
                            Alt: {c.altContact}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-6 py-20 text-center">
        <h2 className="font-display text-4xl md:text-5xl text-foreground">Be the reason your street gets fixed.</h2>
        <p className="text-muted-foreground mt-4 max-w-xl mx-auto">Join thousands of citizens making Indian cities cleaner, safer, and better-lit — one report at a time.</p>
        <Button asChild size="lg" className="mt-8 bg-primary text-primary-foreground">
          <Link to="/report">File your first report <ArrowRight className="ml-2 h-4 w-4" /></Link>
        </Button>
      </section>
    </>
  );
}
