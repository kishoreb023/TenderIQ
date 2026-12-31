
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/context/ThemeContext";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { theme, toggleTheme, mounted } = useTheme();
  const currentTheme = mounted ? theme : "dark";

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2 bg-background selection:bg-cyan-500/20 selection:text-cyan-400">
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        className="absolute top-4 right-4 z-30 size-9 rounded-lg hover:bg-accent/10 transition-colors"
        title={`Switch to ${currentTheme === "dark" ? "Light" : "Dark"} mode`}
        aria-label="Toggle theme"
      >
        {currentTheme === "dark" ? (
          <Sun className="size-4 text-amber-400" />
        ) : (
          <Moon className="size-4 text-slate-700" />
        )}
      </Button>

      {/* Desktop Branding Section */}
      <div className="relative hidden flex-col justify-between bg-gradient-hero p-12 text-white lg:flex overflow-hidden border-r border-white/10">
        <div className="absolute -top-24 -left-24 size-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 size-96 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        <Link to="/" className="relative z-10 flex items-center gap-4">
          <img
            src="/tenderiq-logo.png"
            alt="TenderIQ Logo"
            className="size-16 shrink-0 object-contain"
          />

          <span className="font-['Space_Grotesk'] text-3xl font-extrabold tracking-[-0.06em] text-white">
            TENDER<span className="text-cyan-400">IQ</span>
          </span>
        </Link>

        <div className="relative z-10">
          <h2 className="max-w-md text-4xl font-extrabold leading-tight text-white tracking-tight">
            {title}
          </h2>

          <p className="mt-4 max-w-md text-sm text-slate-300 font-medium leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400 font-mono">
          <span className="size-2 rounded-full bg-emerald-400 emerald-glow" />
          Local AI Architecture · FastAPI · PostgreSQL · Ollama Qwen2.5
        </div>
      </div>

      {/* Login / Register Section */}
      <div className="relative flex items-center justify-center px-4 py-12">
        <div className="absolute top-1/2 left-1/2 size-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/5 blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-md">
          {/* Mobile Branding */}
          <Link to="/" className="mb-8 flex items-center gap-3 lg:hidden">
            <img
              src="/tenderiq-logo.png"
              alt="TenderIQ Logo"
              className="size-14 shrink-0 object-contain"
            />

            <span className="font-['Space_Grotesk'] text-2xl font-extrabold tracking-[-0.06em] text-foreground">
              TENDER<span className="text-cyan-400">IQ</span>
            </span>
          </Link>

          {children}
        </div>
      </div>
    </div>
  );
}
