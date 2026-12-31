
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
      {
        title: "TenderIQ — AI-Powered Tender Intelligence & Bid Decision Support",
      },
      {
        name: "description",
        content:
          "TenderIQ extracts critical information from complex tender documents and turns them into clear, actionable business insights, risks and bid checklists.",
      },
      {
        property: "og:title",
        content: "TenderIQ — AI Tender Intelligence Platform",
      },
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
  {
    icon: Upload,
    title: "Upload Tender",
    text: "Drop the tender PDF into TenderIQ.",
  },
  {
    icon: FileSearch,
    title: "Extract Information",
    text: "Text is extracted and stored securely.",
  },
  {
    icon: Brain,
    title: "AI Analysis",
    text: "Ollama + Qwen2.5:7b analyses the document locally.",
  },
  {
    icon: Gauge,
    title: "Business Insights",
    text: "Requirements, risks and decision support.",
  },
  {
    icon: FileBarChart2,
    title: "Generate Report",
    text: "Download a professional PDF report.",
  },
];

const benefits = [
  {
    icon: Timer,
    title: "Reduce manual reading time",
    text: "Hours of document review compressed into a few minutes of structured reading.",
  },
  {
    icon: BadgeCheck,
    title: "Identify requirements fast",
    text: "Eligibility, technical, financial and document requirements grouped clearly.",
  },
  {
    icon: CalendarClock,
    title: "Never miss a deadline",
    text: "Bid start, submission and opening dates surfaced on a visual timeline.",
  },
  {
    icon: FileSearch,
    title: "Spot missing information",
    text: "See exactly what could not be identified from the extracted text.",
  },
  {
    icon: ShieldAlert,
    title: "Understand potential risks",
    text: "Severity-rated risk insights with the reason behind each one.",
  },
  {
    icon: ClipboardList,
    title: "Prepare bids efficiently",
    text: "A ready checklist your team can work through together.",
  },
];

function Landing() {
  const { theme, toggleTheme, mounted } = useTheme();
  const currentTheme = mounted ? theme : "dark";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-3 transition-opacity hover:opacity-90">
            <img
              src="/tenderiq-logo.png"
              alt="TenderIQ Logo"
              className="size-12 shrink-0 object-contain"
            />

            <span className="flex flex-col">
              <span className="font-['Space_Grotesk'] text-2xl font-extrabold leading-none tracking-[-0.06em] text-foreground">
                TENDER<span className="text-cyan-400">IQ</span>
              </span>

              <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-300">
                Tender Intelligence
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="size-9 rounded-lg transition-colors hover:bg-accent/10"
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
              <Link to="/register">
                Get Started
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-hero text-primary-foreground">
        <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 size-96 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
          <div>
            <Badge className="border border-cyan-300/30 bg-cyan-400/15 px-3 py-1 font-semibold text-white hover:bg-cyan-400/20">
              <span className="mr-2 size-1.5 rounded-full bg-cyan-400" />
              Powered by local Ollama + Qwen2.5:7b
            </Badge>

            <h1 className="mt-7 max-w-2xl font-['Space_Grotesk'] text-4xl font-bold leading-[1.12] tracking-tight text-white md:text-5xl lg:text-6xl">
              Understand Tenders
              <span className="block text-cyan-400">Faster with AI</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-200 md:text-lg">
              TenderIQ extracts critical information from complex tender
              documents and transforms them into clear, actionable business
              insights.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Button size="lg" variant="secondary" asChild>
                <Link to="/register">
                  Get Started
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>

              <Button
                size="lg"
                variant="outline"
                className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link to="/login">Login</Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-slate-200">
              <span className="flex items-center gap-2">
                <BadgeCheck className="size-4 text-cyan-400" />
                AI-powered analysis
              </span>
              <span className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-cyan-400" />
                Risk identification
              </span>
              <span className="flex items-center gap-2">
                <FileBarChart2 className="size-4 text-cyan-400" />
                PDF reports
              </span>
            </div>
          </div>

          {/* Analysis Preview */}
          <div className="rounded-2xl border border-white/15 bg-white/5 p-5 shadow-2xl backdrop-blur-xl md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
                  TenderIQ Intelligence
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  Analysis Preview
                </h2>
              </div>

              <span className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Generated
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {[
                { label: "Executive summary", value: "Generated" },
                { label: "Key requirements", value: "Categorised" },
                { label: "Risk insights", value: "Severity rated" },
                { label: "Missing information", value: "Flagged" },
                { label: "Bid checklist", value: "Interactive" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 text-sm transition-colors hover:bg-white/10"
                >
                  <span className="text-slate-200">{row.label}</span>
                  <span className="text-right font-semibold text-cyan-300">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-3 rounded-xl bg-cyan-400/10 p-4">
              <Brain className="size-5 shrink-0 text-cyan-300" />
              <p className="text-xs leading-relaxed text-slate-200">
                Transforming complex tender documents into structured business
                intelligence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="outline">Core Capabilities</Badge>
          <h2 className="mt-4 font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Built for bid teams
          </h2>
          <p className="mt-4 text-muted-foreground dark:text-slate-300">
            Every capability is focused on one outcome: making a long tender
            document usable in minutes.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card
              key={feature.title}
              className="border-border/60 text-card-foreground shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated"
            >
              <CardContent className="p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-500">
                  <feature.icon className="size-5" />
                </span>

                <h3 className="mt-5 text-base font-semibold text-foreground dark:text-slate-100">
                  {feature.title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-slate-300">
                  {feature.text}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <div className="text-center">
            <Badge variant="outline">Simple Workflow</Badge>
            <h2 className="mt-4 font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              How it works
            </h2>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-5">
            {steps.map((step, index) => (
              <div
                key={step.title}
                className="surface-card rounded-xl border border-border/50 p-5 text-card-foreground transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-500">
                  Step 0{index + 1}
                </span>

                <step.icon className="mt-4 size-6 text-primary" />

                <h3 className="mt-4 text-sm font-semibold text-foreground dark:text-slate-100">
                  {step.title}
                </h3>

                <p className="mt-2 text-xs leading-relaxed text-muted-foreground dark:text-slate-300">
                  {step.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="max-w-2xl">
          <Badge variant="outline">Why TenderIQ</Badge>
          <h2 className="mt-4 font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Why companies use TenderIQ
          </h2>
          <p className="mt-3 text-muted-foreground dark:text-slate-300">
            Make tender review more structured, efficient and easier to manage.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((benefit) => (
            <div
              key={benefit.title}
              className="surface-card rounded-xl border border-border/50 p-6 text-card-foreground transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <span className="flex size-10 items-center justify-center rounded-lg bg-cyan-500/10">
                <benefit.icon className="size-5 text-cyan-500" />
              </span>

              <h3 className="mt-4 text-base font-semibold text-foreground dark:text-slate-100">
                {benefit.title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-muted-foreground dark:text-slate-300">
                {benefit.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Call to Action */}
      <section className="relative overflow-hidden bg-gradient-hero">
        <div className="pointer-events-none absolute -left-24 top-0 size-80 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center text-primary-foreground">
          <img
            src="/tenderiq-logo.png"
            alt="TenderIQ Logo"
            className="mx-auto mb-5 size-16 object-contain"
          />

          <h2 className="font-['Space_Grotesk'] text-3xl font-bold tracking-tight text-white md:text-4xl">
            Start analysing your first tender
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-slate-200">
            Create an account, upload a tender PDF and get a full intelligence
            report.
          </p>

          <Button size="lg" variant="secondary" className="mt-8" asChild>
            <Link to="/register">
              Get Started
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <img
              src="/tenderiq-logo.png"
              alt="TenderIQ Logo"
              className="size-9 object-contain"
            />

            <div>
              <p className="font-['Space_Grotesk'] text-sm font-bold tracking-tight text-foreground">
                TENDER<span className="text-cyan-500">IQ</span>
              </p>
              <p className="text-[10px] text-muted-foreground dark:text-slate-300">
                AI-Powered Tender Intelligence
              </p>
            </div>
          </div>

          <span className="text-xs text-muted-foreground dark:text-slate-300">
            Developed by Kishore B | AI & Data Science
          </span>
        </div>
      </footer>
    </div>
  );
}

