import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Search, Sun, Moon } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/context/ThemeContext";

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, mounted } = useTheme();
  const currentTheme = mounted ? theme : "dark";
  const initials = (user?.fullName ?? "TQ")
    .split(" ")
    .map((part: string) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background text-foreground selection:bg-cyan-500/20 selection:text-cyan-400">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-border/40 bg-card/60 px-4 backdrop-blur-xl md:px-6">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground hover:bg-accent/10" />
            <div className="relative hidden max-w-md flex-1 md:block">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search tenders, documents, reports, requirements..."
                className="h-9.5 pl-10 bg-background/50 border-border/50 focus:border-cyan-500/50 focus:ring-cyan-500/20 transition-all rounded-lg text-xs text-foreground"
                aria-label="Search"
              />
            </div>
            <div className="ml-auto flex items-center gap-2">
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
              <Button variant="ghost" size="icon" className="relative size-9 rounded-lg hover:bg-accent/10" aria-label="Notifications">
                <Bell className="size-4 text-muted-foreground" />
                <span className="absolute top-2 right-2 size-2 rounded-full bg-cyan-400 cyan-glow" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2.5 px-2 hover:bg-accent/10 rounded-lg">
                    <Avatar className="size-8.5 ring-2 ring-cyan-500/30">
                      <AvatarFallback className="bg-gradient-brand text-xs font-bold text-primary-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden text-left sm:block">
                      <span className="block text-xs font-semibold leading-tight text-foreground">
                        {user?.fullName ?? "Guest"}
                      </span>
                      <span className="block text-[11px] leading-tight text-muted-foreground">
                        {user?.companyName ?? "No company"}
                      </span>
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 glass-card border-border/50">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{user?.email ?? "Not signed in"}</DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-border/40" />
                  <DropdownMenuItem asChild className="hover:bg-cyan-500/10 hover:text-cyan-400 cursor-pointer">
                    <Link to="/app/profile">Profile</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="hover:bg-cyan-500/10 hover:text-cyan-400 cursor-pointer">
                    <Link to="/app/settings">Settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border/40" />
                  <DropdownMenuItem asChild className="hover:bg-destructive/10 hover:text-destructive cursor-pointer">
                    <Link to="/login" onClick={() => logout()}>
                      Logout
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
