import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { extractApiErrorMessage } from "./api/client";
import { useAuth } from "./context/auth-context";

interface LocationState {
  from?: { pathname?: string; search?: string };
}

export default function SignIn() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedLogin = login.trim();
    if (!trimmedLogin || !password) {
      setError("Login va parolni kiriting.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await signIn(trimmedLogin, password);
      const state = location.state as LocationState | null;
      const fromPath = state?.from?.pathname;
      const target =
        fromPath && fromPath !== "/sign-in"
          ? `${fromPath}${state?.from?.search ?? ""}`
          : "/";
      navigate(target, { replace: true });
    } catch (err) {
      setError(
        extractApiErrorMessage(err, "Login yoki parol noto'g'ri."),
      );
    } finally {
      setLoading(false);
    }
  }

  const alphabet = [
    ["A", "B", "C", "D"],
    ["E", "F", "G", "H"],
    ["I", "J", "K", "L", "M"],
    ["N", "O", "P", "Q"],
    ["R", "S", "T", "U"],
    ["V", "W", "X", "Y"],
    ["Z"],
  ];

  const highlightedLetters = ["A", "G", "L", "T", "U"];

  return (
    <main className="flex min-h-screen w-full">
      <section
        aria-hidden="true"
        className="hidden min-h-screen w-[51.2%] bg-[#0B6B5D] px-[8%] py-14 text-white md:flex"
      >
        <div className="mx-auto flex w-full max-w-[520px] flex-col">
          <h2 className="mb-5 text-[22px] font-semibold">Lug'at</h2>

          <div className="flex flex-1 flex-col justify-between">
            {alphabet.map((row, index) => (
              <div
                key={index}
                className="flex w-full items-center justify-between"
              >
                {row.map((letter) => (
                  <span
                    key={letter}
                    className={`font-serif text-[clamp(44px,4.8vw,72px)] font-semibold leading-none tracking-[0.35em] ${
                      highlightedLetters.includes(letter)
                        ? "text-[#FFD84D]"
                        : "text-[#A9D8CD]"
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            ))}
          </div>

          <p className="mt-6 text-[16px] text-[#D3EBE5]">
            Talabalar uchun lug'at platformasi
          </p>
        </div>
      </section>

      <section className="flex min-h-screen w-full items-center justify-center bg-white px-6 py-10 md:w-[48.8%] md:px-10">
        <div className="w-full max-w-[380px]">
          <h1 className="mb-2 text-[36px] font-semibold text-[#0F172A]">
            Salom!
          </h1>

          <p className="mb-7 text-base text-[#475569]">
            Davom etish uchun tizimga kiring.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <div className="mb-5 flex flex-col gap-2">
              <label
                htmlFor="login"
                className="text-sm font-medium text-[#0F172A]"
              >
                Login
              </label>

              <input
                id="login"
                name="login"
                type="text"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="login"
                autoComplete="username"
                required
                className="h-[52px] w-full rounded-full border border-[#94A3B8] px-6 text-base text-[#0F172A] outline-none transition-colors focus:border-[#0B6B5D]"
              />
            </div>

            <div className="mb-5 flex flex-col gap-2">
              <label
                htmlFor="password"
                className="text-sm font-medium text-[#0F172A]"
              >
                Parol
              </label>

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="parol"
                  autoComplete="current-password"
                  required
                  className="h-[52px] w-full rounded-full border border-[#94A3B8] px-6 pr-14 text-base text-[#0F172A] outline-none transition-colors focus:border-[#0B6B5D]"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Parolni ko'rsatish yoki yashirish"
                  className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[#475569] hover:bg-slate-100"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                      <path
                        d="M3 3L21 21M10.6 10.6A2 2 0 0013.4 13.4M9.9 5.2A10.8 10.8 0 0112 5c5 0 9 7 9 7a15 15 0 01-3 3.7M6.2 6.2C3.8 7.8 3 12 3 12s4 7 9 7a9.5 9.5 0 004-.9"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                      <path
                        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="3"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="mb-4 text-sm font-medium text-[#B91C1C]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="h-[52px] w-full rounded-full bg-[#0B6B5D] text-base font-semibold text-white transition-colors hover:bg-[#095C50] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Kirilmoqda..." : "Kirish"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#475569]">
            Hisob kerakmi? Administratorga murojaat qiling.
          </p>
        </div>
      </section>
    </main>
  );
}
