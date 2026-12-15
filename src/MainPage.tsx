import { useEffect, useState } from "react";
import { Link } from "react-router";
import { extractApiErrorMessage } from "./api/client";
import {
  dictionariesApi,
  languagesApi,
  usersApi,
  wordsApi,
} from "./api/endpoints";
import { Badge } from "./components/ui/Badge";
import { Skeleton } from "./components/ui/Skeleton";
import { useAuth } from "./context/auth-context";
import { hasAnyImportPermission } from "./lib/permissions";
import type { DictionaryItem } from "./types/api";

interface StatState {
  loading: boolean;
  value: number | null;
  error?: string;
}

export default function MainPage() {
  const { user, permissions, can } = useAuth();

  const canDictionaries = can("dictionary:get-all");
  const canWords = can("word:get-all");
  const canUsers = can("user:get-all");
  const canLanguages = can("language:get-all");

  const [dictionaries, setDictionaries] = useState<DictionaryItem[]>([]);
  const [dictStat, setDictStat] = useState<StatState>({
    loading: canDictionaries,
    value: null,
  });
  const [wordStat, setWordStat] = useState<StatState>({
    loading: canWords,
    value: null,
  });
  const [userStat, setUserStat] = useState<StatState>({
    loading: canUsers,
    value: null,
  });
  const [langStat, setLangStat] = useState<StatState>({
    loading: canLanguages,
    value: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    if (canDictionaries) {
      dictionariesApi
        .getAll(undefined, controller.signal)
        .then((items) => {
          setDictionaries(items);
          setDictStat({ loading: false, value: items.length });
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setDictStat({
            loading: false,
            value: null,
            error: extractApiErrorMessage(err, "Yuklab bo'lmadi"),
          });
        });
    }

    if (canWords) {
      wordsApi
        .getAll({ limit: 1, page: 1 }, controller.signal)
        .then((res) => {
          setWordStat({ loading: false, value: res.meta.total });
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setWordStat({
            loading: false,
            value: null,
            error: extractApiErrorMessage(err, "Yuklab bo'lmadi"),
          });
        });
    }

    if (canUsers) {
      usersApi
        .getAll({ limit: 1, page: 1 }, controller.signal)
        .then((res) => {
          setUserStat({ loading: false, value: res.meta.total });
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setUserStat({
            loading: false,
            value: null,
            error: extractApiErrorMessage(err, "Yuklab bo'lmadi"),
          });
        });
    }

    if (canLanguages) {
      languagesApi
        .getAll(controller.signal)
        .then((items) => {
          setLangStat({ loading: false, value: items.length });
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setLangStat({
            loading: false,
            value: null,
            error: extractApiErrorMessage(err, "Yuklab bo'lmadi"),
          });
        });
    }

    return () => controller.abort();
  }, [canDictionaries, canWords, canUsers, canLanguages]);

  const greetingName = user?.firstName || user?.username || "Admin";

  const statCards = [
    { label: "Lug'atlar soni", visible: canDictionaries, state: dictStat },
    { label: "So'zlar jami", visible: canWords, state: wordStat },
    { label: "Foydalanuvchilar jami", visible: canUsers, state: userStat },
    { label: "Tillar soni", visible: canLanguages, state: langStat },
  ].filter((c) => c.visible);

  const quickLinks = [
    {
      label: "Yangi so'z qo'shish",
      to: "/words?create=1",
      visible: can("word:create"),
    },
    {
      label: "Yangi lug'at",
      to: "/dictionaries?create=1",
      visible: can("dictionary:create"),
    },
    {
      label: "JSON import",
      to: "/import",
      visible: hasAnyImportPermission(permissions),
    },
    {
      label: "So'z turkumlari",
      to: "/parts-of-speech",
      visible: can("part-of-speech:get-all"),
    },
    {
      label: "Foydalanuvchilar",
      to: "/users",
      visible: can("user:get-all"),
    },
  ].filter((link) => link.visible);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-[#0F172A] sm:text-3xl">
          Xush kelibsiz, {greetingName}
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Lug'at platformasi ma'lumotlari va tezkor boshqaruv bo'limlari.
        </p>
      </div>

      {statCards.length > 0 && (
        <section aria-label="Statistika">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                  {card.label}
                </p>
                {card.state.loading ? (
                  <Skeleton className="mt-3 h-8 w-20" />
                ) : card.state.error ? (
                  <div className="mt-2">
                    <p className="text-2xl font-semibold text-[#0F172A]">-</p>
                    <p className="mt-1 text-xs text-[#B91C1C]">
                      {card.state.error}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 font-serif text-3xl font-semibold text-[#0F172A]">
                    {card.state.value ?? 0}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {quickLinks.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Tezkor havolalar
          </h2>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {quickLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0F172A] transition hover:border-[#2F55D4] hover:text-[#2F55D4]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {canDictionaries && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Lug'atlar
            </h2>
            <Link
              to="/dictionaries"
              className="text-sm font-medium text-[#2F55D4] hover:underline"
            >
              Barchasini ko'rish
            </Link>
          </div>

          {dictStat.loading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : dictStat.error ? (
            <p className="text-sm text-[#B91C1C]">{dictStat.error}</p>
          ) : dictionaries.length === 0 ? (
            <p className="text-sm text-[#475569]">
              Hozircha lug'atlar mavjud emas.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {dictionaries.map((dict) => (
                <Link
                  key={dict.id}
                  to={`/words?dictionaryId=${dict.id}`}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] p-4 transition hover:border-[#2F55D4] hover:bg-slate-50/70"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-[#0F172A]">
                        {dict.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#475569]">
                        {dict.sourceLanguage?.title ?? "-"} →{" "}
                        {dict.targetLanguage?.title ?? "-"}
                      </p>
                    </div>
                    <Badge variant={dict.isActive ? "green" : "neutral"}>
                      {dict.isActive ? "Faol" : "Nofaol"}
                    </Badge>
                  </div>
                  <p className="mt-3 text-xs font-medium text-[#475569]">
                    {dict.wordCount} ta so'z
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
