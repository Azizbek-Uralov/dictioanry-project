import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
} from "react-router";
import { AdminLayout } from "./components/layout/AdminLayout";
import {
  PermissionRoute,
  PrivateRoute,
  PublicRoute,
} from "./components/RouteGuards";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { IMPORTABLE_CREATE_PERMISSIONS } from "./lib/permissions";
import MainPage from "./MainPage";
import DictionariesPage from "./pages/DictionariesPage";
import ForbiddenPage from "./pages/ForbiddenPage";
import ImportPage from "./pages/ImportPage";
import LanguagesPage from "./pages/LanguagesPage";
import NotFoundPage from "./pages/NotFoundPage";
import PartsOfSpeechPage from "./pages/PartsOfSpeechPage";
import PermissionsPage from "./pages/PermissionsPage";
import ProfilePage from "./pages/ProfilePage";
import PronunciationCategoriesPage from "./pages/PronunciationCategoriesPage";
import PropertyCategoriesPage from "./pages/PropertyCategoriesPage";
import RolesPage from "./pages/RolesPage";
import UsersPage from "./pages/UsersPage";
import WordDetailPage from "./pages/WordDetailPage";
import WordsPage from "./pages/WordsPage";
import SignIn from "./Sign-in";

function ProtectedShell() {
  return (
    <PrivateRoute>
      <AdminLayout>
        <Outlet />
      </AdminLayout>
    </PrivateRoute>
  );
}

const router = createBrowserRouter([
  {
    path: "/sign-in",
    element: (
      <PublicRoute>
        <SignIn />
      </PublicRoute>
    ),
  },
  {
    path: "/",
    element: <ProtectedShell />,
    children: [
      { index: true, element: <MainPage /> },
      {
        path: "import",
        element: (
          <PermissionRoute anyOf={IMPORTABLE_CREATE_PERMISSIONS}>
            <ImportPage />
          </PermissionRoute>
        ),
      },
      {
        path: "words",
        element: (
          <PermissionRoute permission="word:get-all">
            <WordsPage />
          </PermissionRoute>
        ),
      },
      {
        path: "words/:id",
        element: (
          <PermissionRoute permission="word:get-one">
            <WordDetailPage />
          </PermissionRoute>
        ),
      },
      {
        path: "dictionaries",
        element: (
          <PermissionRoute permission="dictionary:get-all">
            <DictionariesPage />
          </PermissionRoute>
        ),
      },
      {
        path: "languages",
        element: (
          <PermissionRoute permission="language:get-all">
            <LanguagesPage />
          </PermissionRoute>
        ),
      },
      {
        path: "parts-of-speech",
        element: (
          <PermissionRoute permission="part-of-speech:get-all">
            <PartsOfSpeechPage />
          </PermissionRoute>
        ),
      },
      {
        path: "property-categories",
        element: (
          <PermissionRoute permission="property-category:get-all">
            <PropertyCategoriesPage />
          </PermissionRoute>
        ),
      },
      {
        path: "pronunciation-categories",
        element: (
          <PermissionRoute permission="pronunciation-category:get-all">
            <PronunciationCategoriesPage />
          </PermissionRoute>
        ),
      },
      {
        path: "users",
        element: (
          <PermissionRoute permission="user:get-all">
            <UsersPage />
          </PermissionRoute>
        ),
      },
      {
        path: "roles",
        element: (
          <PermissionRoute permission="role:get-all">
            <RolesPage />
          </PermissionRoute>
        ),
      },
      {
        path: "permissions",
        element: (
          <PermissionRoute permission="permission:get-all">
            <PermissionsPage />
          </PermissionRoute>
        ),
      },
      { path: "profile", element: <ProfilePage /> },
      { path: "403", element: <ForbiddenPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
