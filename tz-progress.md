# TZ Progress: Lug'at Admin Frontend

## 1-bosqich: O'rganish natijalari

### Mavjud holat (ishdan oldin)
- Frontend: React 19 + TypeScript (`~7.0.2`) + Vite 8 + Tailwind CSS v4 (`@tailwindcss/vite`) + `axios` + `react-router` (`^8.5.3`).
- Mavjud fayllar:
  - `src/lib/api.ts`: hardcoded `baseURL: "http://10.10.3.168:3000/api/v1"`, `withCredentials` va 401 refresh interceptor yo'q.
  - `src/context/AuthContext.tsx`: faqat `localStorage("permissions")` ga tayangan, `/auth/me` chaqirmaydi, `user` va `signIn`/`signOut` yo'q.
  - `src/Sign-in.tsx`: `/` yo'lida, faqat `login` va `password` yuboradi (`withCredentials: true`), UI dizayni mavjud.
  - `src/MainPage.tsx`: `/main` yo'lida, soxta (`hardcoded`) so'zlar ro'yxati bilan.
  - `src/App.tsx`: `/` va `/main` yo'llari bor, admin sahifalar, layout, 403/404 yo'q.
  - `vite.config.ts`: proxy sozlanmagan.
- Build (`npm run build`): 0 xato. Lint (`npm run lint`): 0 xato, 2 ogohlantirish (`AuthContext.tsx`).

### Yozilishi kerak bo'lgan qismlar
- **Poydevor**: Vite proxy (`/api -> http://localhost:3000`), `src/api/client.ts` (401 refresh navbati, xato formatlash), `AuthContext` (`/auth/me`, cookie sessiya, `user`, `signIn`, `signOut`, `can`), `Can`, `PrivateRoute` / `PublicRoute` / `PermissionRoute`, `AdminLayout` (sidebar + topbar), dizayn tokenlari va shriftlar (`Inter`, `Source Serif 4`), umumiy UI komponentlar (`Modal`, `ConfirmDialog`, `DataTable`, `Pagination`, `FormField`, `Select`, `Badge`, `Toast`, `EmptyState`, `Skeleton`, `PageHeader`, `FileDropzone`, `ProgressBar`).
- **Sahifalar**: Sign-in (`/sign-in`), MainPage (`/`), Tillar (`/languages`), So'z turkumlari (`/parts-of-speech`), Property kategoriyalari (`/property-categories`), Talaffuz kategoriyalari (`/pronunciation-categories`), Lug'atlar (`/dictionaries`), So'zlar (`/words`), So'z sahifasi (`/words/:id`), Foydalanuvchilar (`/users`), Rollar (`/roles`), Ruxsatlar (`/permissions`), Profil (`/profile`), Import (`/import`), `403` va `404`.
- **Import**: `src/features/import/` (parser, schema, validate, plan, execute, report, `ImportWizard`), namuna fayllar `public/import-templates/`.

### Backend tekshiruvida aniqlangan muhim holatlar (kod o'qish va jonli test)
- `LanguageService` (`backend/src/modules/language/language.service.ts`) da `@Injectable()` dekoratori yo'qligi sabab `/api/v1/languages` so'rovlari 500 xato qaytarmoqda.
- `PermissionService.findAll` (`backend/src/modules/auth/perimission/permission.service.ts`) da Prisma `orderBy` noto'g'ri shaklda (`[{ resource: 'asc', action: 'asc' }]`) yozilgani sabab `GET /api/v1/permissions` 500 xato qaytarmoqda.
- `DictionaryService.update` (`backend/src/modules/dictionary/dictionary.service.ts:69`) da `dto.sourceLanguageId ?? current.targetLanguageId` xatosi bor — frontend `PATCH /dictionaries/:id` da doim ikkala til ID sini ham yuborishi kerak.
- Barcha boshqa API endpointlar (`/auth/*`, `/dictionaries`, `/words`, `/meanings`, `/examples`, `/pronunciations`, `/partofspeach`, `/propertycategory`, `/properties`, `/pronunciationcategory`, `/users`, `/roles`) kutilganidek 200/201/400/401/403/404/409 javob bermoqda.

---

## Sahifalar holati

| # | Sahifa / Modul | Yo'l | Holat | Izoh |
| --- | --- | --- | --- | --- |
| 1 | Poydevor (API, Auth, Layout, Komponentlar) | - | TAYYOR EMAS | Boshlanmoqda |
| 2 | Sign-in sahifasi | `/sign-in` | TAYYOR EMAS | Mavjud kodni TZ bo'yicha yangilash kerak |
| 3 | Bosh sahifa (MainPage) | `/` | TAYYOR EMAS | Real API statistika va tezkor havolalar kerak |
| 4 | Tillar | `/languages` | TAYYOR EMAS | |
| 5 | So'z turkumlari | `/parts-of-speech` | TAYYOR EMAS | Property kategoriyalarini biriktirish paneli bilan |
| 6 | Property kategoriyalari | `/property-categories` | TAYYOR EMAS | Property CRUD paneli bilan |
| 7 | Talaffuz kategoriyalari | `/pronunciation-categories` | TAYYOR EMAS | |
| 8 | Lug'atlar | `/dictionaries` | TAYYOR EMAS | Recount va force delete bilan |
| 9 | So'zlar ro'yxati | `/words` | TAYYOR EMAS | Debounce qidiruv, sahifalash, filtrlangan turkum |
| 10 | So'z sahifasi | `/words/:id` | TAYYOR EMAS | Ma'no, misol va talaffuz boshqaruvi |
| 11 | Foydalanuvchilar | `/users` | TAYYOR EMAS | Sahifalash, rol biriktirish |
| 12 | Rollar | `/roles` | TAYYOR EMAS | Ruxsat matritsasi bilan |
| 13 | Ruxsatlar | `/permissions` | TAYYOR EMAS | |
| 14 | Profil | `/profile` | TAYYOR EMAS | |
| 15 | Import | `/import` + modallar | TAYYOR EMAS | JSON parser, validate, plan, execute, hisobot |
| 16 | 403 / 404 sahifalari | `/403`, `*` | TAYYOR EMAS | |
