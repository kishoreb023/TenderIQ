/**
 * DEMO authentication layer.
 *
 * The existing FastAPI backend does not expose auth endpoints yet, so this
 * module keeps a session in localStorage purely so the college demo can show
 * login/registration flows. It is NOT secure production authentication.
 *
 * To connect real backend auth later, replace the bodies of `login`,
 * `register`, `logout` and `requestPasswordReset` with API calls (e.g.
 * POST /auth/login) and keep the same return shapes — no UI changes needed.
 */

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  companyName: string;
  role: string;
  companyId?: number;
}

const USERS_KEY = "tenderiq.users";
const SESSION_KEY = "tenderiq.session";

interface StoredUser extends AuthUser {
  password: string;
}

async function resolveOrCreateCompany(companyName: string, email: string): Promise<number> {
  const apiBase = (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.replace(/\/$/, "") || "http://127.0.0.1:8000";
  try {
    const listRes = await fetch(`${apiBase}/companies/`);
    if (listRes.ok) {
      const companies: Array<{ id: number; name: string }> = await listRes.json();
      const existing = companies.find(
        (c) => c.name.trim().toLowerCase() === companyName.trim().toLowerCase()
      );
      if (existing) {
        return existing.id;
      }
    }
    const createRes = await fetch(`${apiBase}/companies/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: companyName, email }),
    });
    if (createRes.ok) {
      const created = await createRes.json();
      return created.id;
    }
  } catch (err) {
    console.warn("Could not sync company with backend:", err);
  }
  throw new Error("Unable to sync company record with backend. Please ensure backend server is running.");
}

function readUsers(): StoredUser[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(USERS_KEY) ?? "[]") as StoredUser[];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]) {
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getSession(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function setSession(user: AuthUser | null) {
  if (user) {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    if (user.companyId) {
      window.localStorage.setItem("tenderiq_active_company_id", String(user.companyId));
    }
  } else {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem("tenderiq_active_company_id");
  }
  window.dispatchEvent(new Event("tenderiq-auth-change"));
}

export interface RegisterInput {
  fullName: string;
  companyName: string;
  email: string;
  password: string;
  role?: string;
}

export async function register(input: RegisterInput): Promise<AuthUser> {
  const users = readUsers();
  if (users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error("An account with this email already exists.");
  }
  const companyId = await resolveOrCreateCompany(input.companyName, input.email);
  const user: StoredUser = {
    id: crypto.randomUUID(),
    fullName: input.fullName,
    email: input.email,
    companyName: input.companyName,
    role: input.role || "Bid Manager",
    companyId,
    password: input.password,
  };
  writeUsers([...users, user]);
  const { password: _password, ...safe } = user;
  setSession(safe);
  return safe;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const users = readUsers();
  const match = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password,
  );
  if (!match) {
    // Demo convenience: allow the seeded demo account.
    if (email.toLowerCase() === "demo@tenderiq.app" && password === "demo1234") {
      const companyId = await resolveOrCreateCompany("TenderIQ Demo Pvt Ltd", "demo@tenderiq.app");
      const demo: AuthUser = {
        id: "demo-user",
        fullName: "Demo Analyst",
        email: "demo@tenderiq.app",
        companyName: "TenderIQ Demo Pvt Ltd",
        role: "Bid Manager",
        companyId,
      };
      setSession(demo);
      return demo;
    }
    throw new Error("Invalid email or password.");
  }
  let safeUser = { ...match };
  if (!safeUser.companyId) {
    const cid = await resolveOrCreateCompany(safeUser.companyName, safeUser.email);
    safeUser.companyId = cid;
    writeUsers(users.map((u) => (u.id === safeUser.id ? { ...u, companyId: cid } : u)));
  }
  const { password: _password, ...safe } = safeUser;
  setSession(safe);
  return safe;
}

export function logout() {
  setSession(null);
}

export function updateProfile(update: Partial<AuthUser>): AuthUser {
  const current = getSession();
  if (!current) throw new Error("No active session.");
  const next = { ...current, ...update };
  const users = readUsers().map((u) => (u.id === next.id ? { ...u, ...update } : u));
  writeUsers(users);
  setSession(next);
  return next;
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!email) throw new Error("Enter your email address first.");
  // Placeholder — connect to the backend password reset endpoint later.
}
