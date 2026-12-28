import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  Brain,
  CalendarClock,
  ClipboardList,
  FileBarChart2,
  FileSearch,
  Gauge,
  LayoutDashboard,
  ShieldAlert,
  Sparkles,
  Timer,
  Upload,
  Sun,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/context/ThemeContext";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TenderIQ — AI-Powered Tender Intelligence & Bid Decision Support" },
      {
        name: "description",
        content:
          "TenderIQ extracts critical information from complex tender documents and turns it into clear, actionable business insights, risks and bid checklists.",
      },
      { property: "og:title", content: "TenderIQ — AI Tender Intelligence Platform" },
      {
        property: "og:description",
        content:
          "Upload a tender PDF and get an executive summary, requirements, risks, missing information and a bid preparation checklist.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  {
    icon: Brain,
    title: "AI Tender Analysis",
    text: "A local Qwen2.5 model reads the tender and produces a structured, business-focused breakdown.",
  },
  {
    icon: FileSearch,
    title: "Smart Information Extraction",
    text: "Dates, costs, eligibility, scope and contractual details pulled out of hundreds of pages.",
  },
  {
    icon: ShieldAlert,
    title: "Risk Identification",
    text: "Clauses that could affect your bid, each with severity and the reasoning behind it.",
  },
  {
    icon: ClipboardList,
    title: "Bid Checklist",
    text: "An interactive preparation checklist so nothing is missed before submission.",
  },
  {
    icon: LayoutDashboard,
    title: "Tender Dashboard",
    text: "Track every tender, document and analysis status from one professional workspace.",
  },
  {
    icon: FileBarChart2,
    title: "PDF Reports",
    text: "Generate a branded TenderIQ analysis report for internal review or client sharing.",
  },
];

const steps = [
  { icon: Upload, title: "Upload Tender", text: "Drop the tender PDF into TenderIQ." },
  { icon: FileSearch, title: "Extract Information", text: "Text is extracted and stored securely." },
  { icon: Brain, title: "AI Analysis", text: "Ollama + Qwen2.5:7b analyses the document locally." },
  { icon: Gauge, title: "Business Insights", text: "Requirements, risks and decision support." },
  { icon: FileBarChart2, title: "Generate Report", text: "Download a professional PDF report." },
];

const benefits = [
  { icon: Timer, title: "Reduce manual reading time", text: "Hours of document review compressed into a few minutes of structured reading." },
  { icon: BadgeCheck, title: "Identify requirements fast", text: "Eligibility, technical, financial and document requirements grouped clearly." },
  { icon: CalendarClock, title: "Never miss a deadline", text: "Bid start, submission and opening dates surfaced on a visual timeline." },
  { icon: FileSearch, title: "Spot missing information", text: "See exactly what could not be identified from the extracted text." },
  { icon: ShieldAlert, title: "Understand potential risks", text: "Severity-rated risk insights with the reason behind each one." },
  { icon: ClipboardList, title: "Prepare bids efficiently", text: "A ready checklist your team can work through together." },
];

function Landing() {
  const { theme, toggleTheme, mounted } = useTheme();
  const currentTheme = mounted ? theme : "dark";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-gradient-brand text-primary-foreground">
              <Sparkles className="size-4.5" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">TenderIQ</span>
              <span className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
                Tender Intelligence
              </span>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="size-9 rounded-lg hover:bg-accent/10 transition-colors"
              title={`Switch to ${currentTheme === "dark" ? "Light" : "Dark"} mode`}
              aria-label="Toggle theme"
            >
              {currentTheme === "dark" ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-slate-700" />
              )}
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link to="/register">Get Started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <section className="bg-gradient-hero text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
          <div>
            <Badge className="border-white/20 bg-white/10 text-primary-foreground hover:bg-white/15">
              Powered by a local Ollama + Qwen2.5:7b model
            </Badge>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] md:text-5xl lg:text-6xl">
              Understand Tenders Faster with AI
            </h1>
            <p className="mt-5 max-w-xl text-base text-primary-foreground/80 md:text-lg">
              TenderIQ extracts critical information from complex tender documents and transforms
              them into clear, actionable business insights.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" asChild>
                <Link to="/register">
                  Get Started <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/30 bg-transparent text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
                asChild
              >
                <Link to="/login">Login</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur">
            <p className="text-xs uppercase tracking-wide text-primary-foreground/60">
              Analysis preview
            </p>
            <div className="mt-4 space-y-3">
              {[
                { label: "Executive summary", value: "Generated" },
                { label: "Key requirements", value: "Categorised" },
                { label: "Risk insights", value: "Severity rated" },
                { label: "Missing information", value: "Flagged" },
                { label: "Bid checklist", value: "Interactive" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm"
                >
                  <span className="text-primary-foreground/80">{row.label}</span>
                  <span className="font-medium">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-center text-3xl font-semibold">Built for bid teams</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
          Every capability is focused on one outcome: making a long tender document usable in
          minutes.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} className="shadow-card transition-shadow hover:shadow-elevated">
              <CardContent className="p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{feature.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="text-center text-3xl font-semibold">How it works</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-5">
            {steps.map((step, index) => (
              <div key={step.title} className="surface-card p-5">
                <span className="text-xs font-semibold text-primary">Step {index + 1}</span>
                <step.icon className="mt-3 size-5 text-accent" />
                <h3 className="mt-3 text-sm font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-xs text-muted-foreground">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-3xl font-semibold">Why companies use TenderIQ</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((benefit) => (
            <div key={benefit.title} className="surface-card p-6">
              <benefit.icon className="size-5 text-primary" />
              <h3 className="mt-3 text-base font-semibold">{benefit.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{benefit.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-gradient-hero">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-primary-foreground">
          <h2 className="text-3xl font-semibold">Start analysing your first tender</h2>
          <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
            Create an account, upload a tender PDF and get a full intelligence report.
          </p>
          <Button size="lg" variant="secondary" className="mt-7" asChild>
            <Link to="/register">
              Get Started <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-muted-foreground">
          <span>TenderIQ — AI-Powered Tender Intelligence &amp; Bid Decision Support</span>
          <span>College mini project · Local AI architecture</span>
        </div>
      </footer>
    </div>
  );
}
