import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Landmark, Menu, X, LogOut, UserCircle2 } from "lucide-react";
import { auth } from "@/integrations/firebase/client";
import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/report", label: "Report" },
  { to: "/heatmap", label: "Heatmap" },
  { to: "/community", label: "Community" },
  { to: "/chat", label: "Chat" },
  { to: "/admin", label: "Admin" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setEmail(user?.email ?? null);
    });
    return () => unsubscribe();
  }, []);

  const signOut = async () => {
    await firebaseSignOut(auth);
    toast.success("Signed out");
    navigate({ to: "/" });
  };

  return (
    <header className="border-b border-border bg-card/80 backdrop-blur sticky top-0 z-50">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
        <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <img 
            src="https://img.pikbest.com/png-images/20250514/house-cleaning-logo-pro-vector-home-wash-icon-design-_11713062.png!sw800" 
            alt="NagarSeva" 
            className="h-10 w-10 rounded-md"
          />
          <div className="leading-tight">
            <div className="font-display text-lg font-semibold text-foreground">NagarSeva</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground hidden sm:block">Civic Issue Registry</div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
          {NAV.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: true }}
              className="rounded px-3 py-2 text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
              activeProps={{ className: "text-primary bg-secondary" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {email ? (
            <>
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserCircle2 className="h-4 w-4" />
                <span className="max-w-[160px] truncate">{email}</span>
              </span>
              <Button size="sm" variant="outline" onClick={signOut}>
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/signup">Get started</Link>
              </Button>
            </>
          )}
        </div>

        <button
          aria-label="Toggle menu"
          className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-md hover:bg-secondary"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-border bg-card">
          <nav className="container mx-auto px-4 py-3 flex flex-col gap-1">
            {NAV.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                activeOptions={{ exact: true }}
                onClick={() => setOpen(false)}
                className="rounded px-3 py-2.5 text-foreground/80 hover:bg-secondary"
                activeProps={{ className: "text-primary bg-secondary" }}
              >
                {l.label}
              </Link>
            ))}
            <div className="h-px bg-border my-2" />
            {email ? (
              <button onClick={() => { setOpen(false); signOut(); }} className="rounded px-3 py-2.5 text-left text-foreground/80 hover:bg-secondary inline-flex items-center gap-2">
                <LogOut className="h-4 w-4" /> Sign out ({email})
              </button>
            ) : (
              <div className="flex gap-2 pt-1">
                <Button asChild variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild className="flex-1" onClick={() => setOpen(false)}>
                  <Link to="/signup">Get started</Link>
                </Button>
              </div>
            )}
          </nav>
        </div>
      )}

      <div className="gold-rule" />
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card mt-20">
      <div className="container mx-auto px-6 py-10 grid md:grid-cols-3 gap-8 text-sm">
        <div>
          <div className="font-display text-lg text-foreground">NagarSeva</div>
          <p className="text-muted-foreground mt-2 max-w-xs">
            A citizen-first civic reporting platform connecting reports to the right departments across Indian cities.
          </p>
        </div>
        <div>
          <div className="font-semibold text-foreground mb-2">Quick Links</div>
          <ul className="space-y-1 text-muted-foreground">
            <li><Link to="/report" className="hover:text-foreground">Report Issue</Link></li>
            <li><Link to="/heatmap" className="hover:text-foreground">View Heatmap</Link></li>
            <li><Link to="/admin" className="hover:text-foreground">Admin Dashboard</Link></li>
          </ul>
        </div>
        <div>
          <div className="font-semibold text-foreground mb-2">For Authorities</div>
          <p className="text-muted-foreground">
            Department dashboards route complaints automatically by category for faster municipal response.
          </p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} NagarSeva · Built for Indian cities
      </div>
    </footer>
  );
}
