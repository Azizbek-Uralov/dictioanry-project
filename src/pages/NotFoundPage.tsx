import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-8 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
        404
      </p>
      <h1 className="mt-2 font-serif text-2xl font-semibold text-[#0F172A]">
        Sahifa topilmadi
      </h1>
      <p className="mt-2 text-sm text-[#475569]">
        Bunday sahifa mavjud emas.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#2F55D4] px-5 text-sm font-medium text-white transition hover:bg-[#2444B0]"
      >
        Bosh sahifaga qaytish
      </Link>
    </div>
  );
}
