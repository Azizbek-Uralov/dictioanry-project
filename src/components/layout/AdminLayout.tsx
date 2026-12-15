import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../../context/auth-context";
import { hasAnyImportPermission } from "../../lib/permissions";

interface NavItem {
  label: string;
  to: string;
  permission?: string;
  isVisible?: (permissions: string[]) => boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "LUG'AT",
    items: [
      { label: "Bosh sahifa", to: "/" },
      { label: "Lug'atlar", to: "/dictionaries", permission: "dictionary:get-all" },
      { label: "So'zlar", to: "/words", permission: "word:get-all" },
      {
        label: "Import",
        to: "/import",
        isVisible: (perms) => hasAnyImportPermission(perms),
      },
    ],
  },
  {
    title: "MA'LUMOTNOMALAR",
    items: [
      { label: "Tillar", to: "/languages", permission: "language:get-all" },
      {
        label: "So'z turkumlari",
        to: "/parts-of-speech",
        permission: "part-of-speech:get-all",
      },
      {
        label: "Property kategoriyalari",
        to: "/property-categories",
        permission: "property-category:get-all",
      },
      {
        label: "Talaffuz kategoriyalari",
        to: "/pronunciation-categories",
        permission: "pronunciation-category:get-all",
      },
    ],
  },
  {
    title: "KIRISH HUQUQI",
    items: [
      { label: "Foydalanuvchilar", to: "/users", permission: "user:get-all" },
      { label: "Rollar", to: "/roles", permission: "role:get-all" },
      { label: "Ruxsatlar", to: "/permissions", permission: "permission:get-all" },
    ],
  },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, permissions, can, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.isVisible) return item.isVisible(permissions);
      if (item.permission) return can(item.permission);
      return true;
    }),
  })).filter((group) => group.items.length > 0);

  const displayName = user
    ? `${user.firstName} ${user.lastName}`.trim() || user.username
    : "Foydalanuvchi";
  const initial = (user?.firstName?.[0] || user?.username?.[0] || "U").toUpperCase();

  async function handleSignOut() {
    await signOut();
    navigate("/sign-in", { replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#14213D] text-[#C7D0E8]">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link
          to="/"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#223259] text-white">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <path
                d="M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            Lug'at
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Menyuni yopish"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#C7D0E8] hover:bg-[#223259] lg:hidden"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <nav aria-label="Asosiy navigatsiya" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8FA0C9]">
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center rounded-[10px] px-3 text-sm font-medium transition ${
                        isActive
                          ? "bg-[#223259] text-white"
                          : "text-[#C7D0E8] hover:bg-[#223259]/60 hover:text-white"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#F1F5F9]">
      {/* Desktop sidebar */}
      <aside className="hidden w-[260px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/55"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-[260px] shrink-0">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Menyuni ochish"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-[#E2E8F0] text-[#0F172A] hover:bg-slate-50 lg:hidden"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                <path
                  d="M4 6h16M4 12h16M4 18h16"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <span className="text-sm font-medium text-[#475569]">
              Boshqaruv paneli
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/profile"
              className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 transition hover:bg-slate-100"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2F55D4] text-xs font-semibold text-white">
                {initial}
              </span>
              <span className="hidden text-sm font-medium text-[#0F172A] sm:inline">
                {user?.username ?? displayName}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#E2E8F0] px-3.5 text-sm font-medium text-[#0F172A] transition hover:bg-red-50 hover:text-[#B91C1C]"
            >
              Chiqish
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
