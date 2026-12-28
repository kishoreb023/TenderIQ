import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/app/profile")({
  head: () => ({
    meta: [
      { title: "Profile — TenderIQ" },
      { name: "description", content: "Your TenderIQ account details." },
      { property: "og:title", content: "Profile — TenderIQ" },
      { property: "og:description", content: "Your TenderIQ account details." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, saveProfile } = useAuth();
  const [form, setForm] = useState({ fullName: "", companyName: "", role: "" });

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName,
        companyName: user.companyName,
        role: user.role,
      });
    }
  }, [user]);

  const save = () => {
    try {
      saveProfile(form);
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update profile.");
    }
  };

  return (
    <>
      <PageHeader title="Profile" description="Your TenderIQ account details." />
      <Card className="max-w-2xl shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={user?.email ?? ""} readOnly disabled />
          </div>
          <div>
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="companyName">Company</Label>
            <Input
              id="companyName"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="role">Role</Label>
            <Input
              id="role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            />
          </div>
          <div>
            <Button onClick={save} disabled={!user}>
              Save profile
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Accounts are stored locally for this demo. Connecting backend authentication later will
            not require UI changes.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
