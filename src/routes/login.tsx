import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { auth, googleProvider, facebookProvider } from "@/integrations/firebase/client";
import { signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, FacebookAuthProvider } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Landmark, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — NagarSeva" },
      { name: "description", content: "Sign in to your NagarSeva account to track your civic reports." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast.success("Welcome back");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Sign in failed");
    }
    setLoading(false);
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success("Welcome back");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Google sign in failed");
    }
    setLoading(false);
  };

  const signInWithFacebook = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, facebookProvider);
      toast.success("Welcome back");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Facebook sign in failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-primary text-primary-foreground p-12 relative overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-gold text-gold-foreground flex items-center justify-center">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="font-display text-xl">NagarSeva</div>
        </div>
        <div>
          <div className="h-px w-16 bg-gold mb-6" />
          <h2 className="font-display text-4xl leading-tight">A civic registry built for the people who walk these streets every day.</h2>
          <p className="mt-6 text-primary-foreground/70 max-w-md">Sign in to follow your reports, comment on neighbourhood issues, and watch your area improve.</p>
        </div>
        <div className="text-xs uppercase tracking-[0.2em] text-primary-foreground/60">Citizen · Civic · Accountable</div>
      </div>

      <div className="flex items-center justify-center p-6 md:p-12 bg-background">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-6">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Welcome back</div>
            <h1 className="font-display text-4xl mt-2 text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground mt-2">Use your registered email and password to continue.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">Or continue with</span></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" onClick={signInWithGoogle} disabled={loading}>
              Google
            </Button>
            <Button type="button" variant="outline" onClick={signInWithFacebook} disabled={loading}>
              Facebook
            </Button>
          </div>

          <div className="text-sm text-center text-muted-foreground">
            New to NagarSeva?{" "}
            <Link to="/signup" className="text-primary font-medium hover:underline">Create an account</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
