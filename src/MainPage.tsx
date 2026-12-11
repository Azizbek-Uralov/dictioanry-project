import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "./context/AuthContext";

interface Word {
  id: number;
  word: string;
  translation: string;
  definition: string;
  level: string;
  category: string;
}

const words: Word[] = [
  {
    id: 1,
    word: "Abandon",
    translation: "Tark etmoq, tashlab ketmoq",
    definition: "To leave someone or something permanently.",
    level: "B1",
    category: "Verb",
  },
  {
    id: 2,
    word: "Ability",
    translation: "Qobiliyat, salohiyat",
    definition: "The power or skill to do something.",
    level: "A2",
    category: "Noun",
  },
  {
    id: 3,
    word: "Accurate",
    translation: "Aniq, to'g'ri",
    definition: "Correct and without mistakes.",
    level: "B2",
    category: "Adjective",
  },
  {
    id: 4,
    word: "Achieve",
    translation: "Erishmoq, amalga oshirmoq",
    definition: "To succeed in doing or getting something.",
    level: "B1",
    category: "Verb",
  },
  {
    id: 5,
    word: "Advantage",
    translation: "Afzallik, ustunlik",
    definition: "Something that helps you to be successful.",
    level: "B1",
    category: "Noun",
  },
  {
    id: 6,
    word: "Ambitious",
    translation: "Shuhratparast, intiluvchan",
    definition: "Having a strong desire to succeed.",
    level: "B2",
    category: "Adjective",
  },
];

function MainPage() {
  const [search, setSearch] = useState("");

  const navigate = useNavigate();
  const { permissions, hasPermission, logout } = useAuth();

  const filteredWords = words.filter((word) =>
    `${word.word} ${word.translation}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  function handleLogout() {
    logout();
    navigate("/", { replace: true });
  }

  return (
    <main className="min-h-screen bg-[#F7F8F6]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-bold text-[#0D7061]">Lug'at</h1>
            <p className="text-sm text-gray-500">English Dictionary</p>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-gray-600 sm:block">
              {permissions.length} permissions
            </span>

            <button
              onClick={handleLogout}
              className="rounded-full bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
            >
              Chiqish
            </button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-[#171923]">My Dictionary</h2>

          <p className="mt-2 text-gray-500">
            Ingliz tilidagi so'zlaringizni o'rganing va yodlang.
          </p>
        </div>

        <div className="mb-8">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="So'z yoki tarjimasini qidiring..."
            className="h-14 w-full rounded-xl border border-gray-200 bg-white px-5 text-base outline-none transition focus:border-[#0D7061] sm:max-w-xl"
          />
        </div>

        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#171923]">All Words</h3>

          <span className="rounded-full bg-[#E2F0EC] px-4 py-2 text-sm font-medium text-[#0D7061]">
            {filteredWords.length} words
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredWords.map((word) => (
            <article
              key={word.id}
              className="rounded-2xl border border-gray-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="mb-5 flex items-start justify-between">
                <div>
                  <h4 className="text-2xl font-bold text-[#171923]">
                    {word.word}
                  </h4>

                  <p className="mt-1 text-sm text-gray-400">{word.category}</p>
                </div>

                <span className="rounded-lg bg-[#E2F0EC] px-3 py-1.5 text-sm font-semibold text-[#0D7061]">
                  {word.level}
                </span>
              </div>

              <div className="mb-4">
                <p className="text-lg font-medium text-[#0D7061]">
                  {word.translation}
                </p>
              </div>

              <div className="border-t border-gray-100 pt-4">
                <p className="text-sm leading-6 text-gray-500">
                  {word.definition}
                </p>
              </div>
            </article>
          ))}
        </div>

        {filteredWords.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center">
            <p className="text-lg font-medium text-gray-600">
              Hech qanday so'z topilmadi.
            </p>
          </div>
        )}

        {hasPermission("user:get-all") && (
          <div className="mt-10 rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="font-semibold text-[#171923]">Admin imkoniyati</h3>
            <p className="mt-2 text-sm text-gray-500">
              Siz foydalanuvchilar ro'yxatini ko'rish huquqiga egasiz.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

export default MainPage;
