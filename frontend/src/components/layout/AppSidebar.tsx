
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  FileBarChart2,
  FileText,
  GitCompare,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  Upload,
  UserRound,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";

const workspace = [
  { title: "Dashboard", url: "/app", icon: LayoutDashboard, exact: true },
  { title: "Tenders", url: "/app/tenders", icon: FileText },
  { title: "Upload Tender", url: "/app/upload", icon: Upload },
  { title: "Analysis", url: "/app/analysis", icon: Sparkles },
  { title: "Compare Tenders", url: "/app/compare", icon: GitCompare },
  { title: "Reports", url: "/app/reports", icon: FileBarChart2 },
];

const organisation = [
  { title: "Companies", url: "/app/companies", icon: Building2 },
  { title: "Profile", url: "/app/profile", icon: UserRound },
  { title: "Settings", url: "/app/settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { logout } = useAuth();

  const isActive = (url: string, exact?: boolean) =>
    exact ? pathname === url : pathname === url || pathname.startsWith(`${url}/`);

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-border/40 bg-sidebar/80 backdrop-blur-xl"
    >
      <SidebarHeader className="border-b border-sidebar-border/50 py-3">
        <Link
          to="/app"
          className="flex items-center gap-3 px-2 py-1.5 transition-all hover:opacity-90"
        >
          <img
            src="/tenderiq-logo.png"
            alt="TenderIQ Logo"
            className="size-10 shrink-0 rounded-xl object-contain"
          />

          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate font-['Space_Grotesk'] text-xl font-extrabold tracking-[-0.05em] text-sidebar-foreground">
                TENDER<span className="text-cyan-400">IQ</span>
              </span>

              <span className="block truncate text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                AI Bid Intelligence
              </span>
            </span>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            Workspace
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              {workspace.map((item) => {
                const active = isActive(item.url, item.exact);

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className={
                        active
                          ? "bg-cyan-500/10 text-cyan-400 font-semibold border-r-2 border-cyan-400 rounded-r-none"
                          : "hover:bg-accent/10 hover:text-foreground transition-all"
                      }
                    >
                      <Link to={item.url} className="flex items-center gap-3">
                        <item.icon
                          aria-hidden="true"
                          className={
                            active
                              ? "size-4 text-cyan-400"
                              : "size-4 text-muted-foreground"
                          }
                        />
                        <span className="text-xs">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            Organisation
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              {organisation.map((item) => {
                const active = isActive(item.url);

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className={
                        active
                          ? "bg-violet-500/10 text-violet-400 font-semibold border-r-2 border-violet-400 rounded-r-none"
                          : "hover:bg-accent/10 hover:text-foreground transition-all"
                      }
                    >
                      <Link to={item.url} className="flex items-center gap-3">
                        <item.icon
                          aria-hidden="true"
                          className={
                            active
                              ? "size-4 text-violet-400"
                              : "size-4 text-muted-foreground"
                          }
                        />
                        <span className="text-xs">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/50 py-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Logout"
              className="hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-all"
            >
              <Link
                to="/login"
                onClick={() => logout()}
                className="flex items-center gap-3"
              >
                <LogOut aria-hidden="true" className="size-4" />
                <span className="text-xs">Logout</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
