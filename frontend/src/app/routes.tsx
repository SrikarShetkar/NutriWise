import { lazy, Suspense } from 'react';
import { createBrowserRouter } from "react-router";
const PantryPage = lazy(() => import("./pages/PantryPage"));
import { LandingPageV2 } from "./pages/LandingPageV2";
import { LoginPage } from "./pages/LoginPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage").then(m=>({default:m.AdminDashboardPage})));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then(m=>({default:m.ProfilePage})));
const WellnessPage = lazy(() => import("./pages/WellnessPage").then(m=>({default:m.WellnessPage})));
const Dashboard = lazy(() => import("./pages/Dashboard").then(m=>({default:m.Dashboard})));
const RecipeFinderPage = lazy(() => import("./pages/RecipeFinderPage").then(m=>({default:m.RecipeFinderPage})));
const ComparisonPage = lazy(() => import("./pages/ComparisonPage").then(m=>({default:m.ComparisonPage})));
const NutritionTipsPage = lazy(() => import("./pages/NutritionTipsPage").then(m=>({default:m.NutritionTipsPage})));
const FoodAnalyzerPage = lazy(() => import("./pages/FoodAnalyzerPage").then(m=>({default:m.FoodAnalyzerPage})));
const SeasonalFoodsPage = lazy(() => import("./pages/SeasonalFoodsPage").then(m=>({default:m.SeasonalFoodsPage})));
const FoodSwapsPage = lazy(() => import("./pages/FoodSwapsPage").then(m=>({default:m.FoodSwapsPage})));
const DiseasePrecautionsPage = lazy(() => import("./pages/DiseasePrecautionsPage").then(m=>({default:m.DiseasePrecautionsPage})));
const VitaminSourcesPage = lazy(() => import("./pages/VitaminSourcesPage").then(m=>({default:m.VitaminSourcesPage})));
import { RootLayout } from "./layouts/RootLayout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminProtectedRoute } from "./components/AdminProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: LandingPageV2,
  },
  {
    path: "/landing",
    Component: LandingPageV2,
  },
  {
    path: "/",
    Component: RootLayout,
    children: [
      { path: "pantry", Component: () => <ProtectedRoute><PantryPage /></ProtectedRoute> },
      { path: "wellness", Component: () => <ProtectedRoute><WellnessPage /></ProtectedRoute> },
      { path: "login", Component: LoginPage },
      { path: "signup", Component: LoginPage }, // Reuse LoginPage for signup
      { path: "admin/login", Component: AdminLoginPage },
      {
        path: "admin/dashboard",
        Component: () => (
          <AdminProtectedRoute>
            <AdminDashboardPage />
          </AdminProtectedRoute>
        ),
      },
      {
        path: "profile",
        Component: () => (
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: "dashboard",
        Component: () => (
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: "recipes",
        Component: () => (
          <ProtectedRoute>
            <RecipeFinderPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "comparison",
        Component: () => (
          <ProtectedRoute>
            <ComparisonPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "tips",
        Component: () => (
          <ProtectedRoute>
            <NutritionTipsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "analyzer",
        Component: () => (
          <ProtectedRoute>
            <FoodAnalyzerPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "seasonal",
        Component: () => (
          <ProtectedRoute>
            <SeasonalFoodsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "swaps",
        Component: () => (
          <ProtectedRoute>
            <FoodSwapsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "health",
        Component: () => (
          <ProtectedRoute>
            <DiseasePrecautionsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: "vitamins",
        Component: () => (
          <ProtectedRoute>
            <VitaminSourcesPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
]);