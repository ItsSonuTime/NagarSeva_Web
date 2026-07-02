import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { auth, googleProvider, facebookProvider } from "@/integrations/firebase/client";
import { createUserWithEmailAndPassword, signInWithPopup, updateProfile } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Landmark, Loader2, ShieldCheck, MapPin, Building2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create account — NagarSeva" },
      { name: "description", content: "Create your NagarSeva account and start reporting civic issues in your city." },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: name });
      toast.success("Account created successfully");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Account creation failed");
    }
    setLoading(false);
  };

  const signUpWithGoogle = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success("Account created successfully");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Google sign up failed");
    }
    setLoading(false);
  };

  const signUpWithFacebook = async () => {
    setLoading(true);
    try {
      await signInWithPopup(auth, facebookProvider);
      toast.success("Account created successfully");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error(error.message || "Facebook sign up failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 md:p-12 bg-background order-2 lg:order-1">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-6">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Join NagarSeva</div>
            <h1 className="font-display text-4xl mt-2 text-foreground">Create your account</h1>
            <p className="text-sm text-muted-foreground mt-2">Be the citizen who turns a complaint into a fix.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Asha Patel" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create account"}
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">Or continue with</span></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" onClick={signUpWithGoogle} disabled={loading}>
              Google
            </Button>
            <Button type="button" variant="outline" onClick={signUpWithFacebook} disabled={loading}>
              Facebook
            </Button>
          </div>

          <div className="text-sm text-center text-muted-foreground">
            Already registered?{" "}
            <Link to="/login" className="text-primary font-medium hover:underline">Sign in</Link>
          </div>
        </form>
      </div>

      <div className="hidden lg:flex flex-col justify-between bg-primary text-primary-foreground p-12 order-1 lg:order-2 relative overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-gold text-gold-foreground flex items-center justify-center">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="font-display text-xl">NagarSeva</div>
        </div>
        <div>
          <div className="h-px w-16 bg-gold mb-6" />
          <h2 className="font-display text-4xl leading-tight">Your city listens — when enough voices speak together.</h2>
          <ul className="mt-8 space-y-4 text-primary-foreground/80">
            <li className="flex gap-3"><MapPin className="h-5 w-5 text-gold shrink-0 mt-0.5" /> Pin issues on a live civic heatmap</li>
            <li className="flex gap-3"><Building2 className="h-5 w-5 text-gold shrink-0 mt-0.5" /> Reports auto-routed to the right department</li>
            <li className="flex gap-3"><ShieldCheck className="h-5 w-5 text-gold shrink-0 mt-0.5" /> Transparent status updates, always</li>
          </ul>
        </div>
        <div className="text-xs uppercase tracking-[0.2em] text-primary-foreground/60">Citizen · Civic · Accountable</div>
      </div>
    </div>
  );
}
