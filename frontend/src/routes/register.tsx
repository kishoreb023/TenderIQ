import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthShell } from "@/components/layout/AuthShell";
import { register } from "@/services/auth";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create your TenderIQ account" },
      {
        name: "description",
        content: "Register a TenderIQ workspace and start analysing tender documents with AI.",
      },
      { property: "og:title", content: "Create your TenderIQ account" },
      { property: "og:description", content: "Register a TenderIQ workspace for AI tender analysis." },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    companyName: "",
    email: "",
    role: "Bid Manager",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (form.password.length < 6) {
      toast.error("Use a password with at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await register({
        fullName: form.fullName,
        companyName: form.companyName,
        email: form.email,
        password: form.password,
        role: form.role,
      });
      toast.success("Account created. Welcome to TenderIQ.");
      navigate({ to: "/app" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Turn tender documents into decisions"
      subtitle="Create your workspace to upload tenders, run AI analysis and generate professional reports."
    >
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>Create account</CardTitle>
          <CardDescription>Set up your company profile in TenderIQ.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" required value={form.fullName} onChange={update("fullName")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="companyName">Company name</Label>
                <Input
                  id="companyName"
                  required
                  value={form.companyName}
                  onChange={update("companyName")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role (optional)</Label>
                <Input id="role" value={form.role} onChange={update("role")} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={form.email} onChange={update("email")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={form.password}
                  onChange={update("password")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={update("confirmPassword")}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              Create account
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already registered?{" "}
              <Link to="/login" className="text-primary hover:underline">
                Go to login
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
