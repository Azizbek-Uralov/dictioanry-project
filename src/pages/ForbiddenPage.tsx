import { Link } from "react-router";

export default function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-8 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
        403
      </p>
      <h1 className="mt-2 font-serif text-2xl font-semibold text-[#0F172A]">
        Ruxsat yo'q
      </h1>
      <p className="mt-2 text-sm text-[#475569]">
        Sizda bu sahifani ko'rish uchun ruxsat yo'q.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#2F55D4] px-5 text-sm font-medium text-white transition hover:bg-[#2444B0]"
      >
        Bosh sahifaga qaytish
      </Link>
    </div>
  );
}
