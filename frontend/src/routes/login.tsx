import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { login, requestPasswordReset } from "@/services/auth";
import { AuthShell } from "@/components/layout/AuthShell";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — TenderIQ" },
      { name: "description", content: "Sign in to your TenderIQ workspace to analyse tender documents." },
      { property: "og:title", content: "Login — TenderIQ" },
      { property: "og:description", content: "Sign in to your TenderIQ tender intelligence workspace." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      navigate({ to: "/app" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Sign in to TenderIQ"
      subtitle="AI-Powered Tender Intelligence & Bid Decision Support"
    >
      <Card className="glass-card border-border/40">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-foreground">Sign In</CardTitle>
          <CardDescription className="text-xs text-muted-foreground">Access your tender analysis workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email Address</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="bg-background/40 border-border/50 focus:border-cyan-500/50 focus:ring-cyan-500/20 text-xs rounded-lg"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="bg-background/40 border-border/50 focus:border-cyan-500/50 focus:ring-cyan-500/20 text-xs rounded-lg"
              />
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                className="text-cyan-400 hover:underline font-medium"
                onClick={async () => {
                  try {
                    await requestPasswordReset(email);
                    toast.info("Password reset will be handled by the backend once auth is connected.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Unable to continue.");
                  }
                }}
              >
                Forgot password?
              </button>
              <Link to="/register" className="text-muted-foreground hover:text-foreground font-medium">
                Create an account
              </Link>
            </div>
            <Button type="submit" className="w-full bg-gradient-brand text-primary-foreground font-semibold cyan-glow text-xs" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin mr-2" />}
              Sign In
            </Button>
          </form>
          <p className="mt-5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 text-xs text-muted-foreground font-medium">
            Demo Account: <strong className="text-cyan-400">demo@tenderiq.app</strong> / <strong className="text-cyan-400">demo1234</strong>
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
