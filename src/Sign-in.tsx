import { useState, type FormEvent } from "react";

function SignIn() {
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Axios orqali backendga request yuboramiz.
  };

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
      <section className="hidden min-h-screen w-[51.2%] bg-[#0D7061] px-[9%] py-16 text-white md:flex">
        <div className="mx-auto flex w-full max-w-147.5 flex-col">
          <h2 className="mb-5 text-[27px] font-bold">Lug'at</h2>
          <div className="flex flex-1 flex-col justify-between">
            {alphabet.map((row, index) => (
              <div
                key={index}
                className="flex w-full items-center justify-between"
              >
                {row.map((letter) => (
                  <span
                    key={letter}
                    className={`font-serif text-[clamp(48px,5.3vw,84px)] font-bold leading-none ${
                      highlightedLetters.includes(letter)
                        ? "text-[#FFD34E]"
                        : "text-[#A4D8CD]"
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            ))}
          </div>

          <p className="mt-6 text-[17px] text-[#C3E4DD]">
            Talabalar uchun lug'at platformasi
          </p>
        </div>
      </section>

      {/* RIGHT SECTION */}
      <section className="flex min-h-screen w-full items-center justify-center bg-white px-6 py-10 md:w-[48.8%] md:px-10">
        <div className="w-full max-w-114">
          <h1 className="mb-2 text-[40px] font-bold text-[#151C2E]">Salom!</h1>

          <p className="mb-7 text-lg text-[#596477]">
            Davom etish uchun tizimga kiring.
          </p>

          <form onSubmit={handleSubmit}>
            {/* LOGIN */}
            <div className="mb-7 flex flex-col gap-2">
              <label htmlFor="login" className="text-[17px] text-[#384255]">
                Login
              </label>

              <input
                id="login"
                name="login"
                type="text"
                placeholder="login"
                autoComplete="username"
                required
                className="h-15.75 w-full rounded-full border border-[#A8B1C0] px-6.5 text-[17px] text-[#252C3B] outline-none transition-colors focus:border-[#0D7061]"
              />
            </div>

            {/* PASSWORD */}
            <div className="mb-7 flex flex-col gap-2">
              <label htmlFor="password" className="text-[17px] text-[#384255]">
                Parol
              </label>

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="parol"
                  autoComplete="current-password"
                  required
                  className="h-15.75 w-full rounded-full border border-[#A8B1C0] px-6.5 pr-15 text-[17px] text-[#252C3B] outline-none transition-colors focus:border-[#0D7061]"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Parolni ko'rsatish yoki yashirish"
                  className="absolute right-5 top-1/2 -translate-y-1/2 text-[#596477]"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                      <path
                        d="M3 3L21 21M10.6 10.6A2 2 0 0013.4 13.4M9.9 5.2A10.8 10.8 0 0112 5c5 0 9 7 9 7a15 15 0 01-3 3.7M6.2 6.2C3.8 7.8 3 12 3 12s4 7 9 7a9.5 9.5 0 004-.9"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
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

            {/* SUBMIT */}
            <button
              type="submit"
              className="h-15.75 w-full rounded-full bg-[#0D7061] text-[19px] font-semibold text-white transition-colors hover:bg-[#095C50] active:scale-[0.99]"
            >
              Kirish
            </button>
          </form>

          <p className="mt-6.5 text-center text-[17px] text-[#596477]">
            Hisob kerakmi? Administratorga murojaat qiling.
          </p>
        </div>
      </section>
    </main>
  );
}

export default SignIn;
