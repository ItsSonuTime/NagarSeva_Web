import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { db } from "@/integrations/firebase/client";
import { ref as dbRef, onValue } from 'firebase/database';
import { IssueMap, type IssuePoint } from "@/components/IssueMap";
import { CATEGORIES, INDIAN_CITIES, categoryInfo } from "@/lib/civic";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/heatmap")({
  head: () => ({ meta: [{ title: "Live Civic Heatmap — NagarSeva" }, { name: "description", content: "See live density of civic complaints across Indian cities." }] }),
  component: HeatmapPage,
});

function HeatmapPage() {
  const [city, setCity] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [mode, setMode] = useState<"heat" | "markers" | "both">("both");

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
        setIssues(issuesArray);
      } else {
        setIssues([]);
      }
    }, (error) => {
      console.error("Error fetching issues:", error);
    });

    return () => unsubscribe();
  }, []);

  const filtered = useMemo(
    () => issues.filter((i) => (city === "all" || i.city === city) && (category === "all" || i.category === category)),
    [issues, city, category],
  );

  const byCategory = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((i) => { m[i.category] = (m[i.category] ?? 0) + 1; });
    return m;
  }, [filtered]);

  return (
    <div className="container mx-auto px-6 py-12">
      <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Live density</div>
      <h1 className="mt-2 font-display text-4xl md:text-5xl text-foreground">Civic Heatmap</h1>
      <p className="text-muted-foreground mt-3 max-w-2xl">Hot zones reveal where civic infrastructure needs the most urgent attention.</p>
      <div className="gold-rule mt-6 mb-8" />

      <div className="grid lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-5 bg-card border border-border rounded-xl p-5 h-fit">
          <div className="space-y-2">
            <Label>City</Label>
            <Select value={city} onValueChange={setCity}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cities</SelectItem>
                {INDIAN_CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>View</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {(["heat","markers","both"] as const).map((m) => (
                <Button key={m} type="button" size="sm" variant={mode === m ? "default" : "outline"} onClick={() => setMode(m)} className="capitalize">{m}</Button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Breakdown</div>
            <div className="space-y-2">
              {CATEGORIES.map((c) => (
                <div key={c.value} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                    {c.label}
                  </span>
                  <span className="font-mono text-muted-foreground">{byCategory[c.value] ?? 0}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md bg-secondary p-3 text-xs text-secondary-foreground">
            <div className="font-semibold">{filtered.length}</div>
            <div className="text-muted-foreground">issues plotted</div>
          </div>
        </aside>

        <div className="lg:col-span-9">
          <IssueMap issues={filtered} mode={mode} height="680px" center={city === "all" ? [22.5, 79] : (() => {
            const f = filtered[0];
            return f ? [f.latitude, f.longitude] : [22.5, 79];
          })()} zoom={city === "all" ? 5 : 11} />

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="font-semibold uppercase tracking-wider">Density legend:</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-6 rounded" style={{ background: "linear-gradient(90deg,#1e3a8a,#ca8a04,#dc2626,#7f1d1d)" }} />Low → High</span>
          </div>
        </div>
      </div>
    </div>
  );
}
