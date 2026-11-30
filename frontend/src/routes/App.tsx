import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import LandingPage from "../pages/LandingPage";
import DashboardApp from "./DashboardApp";
import NotFound from "../pages/NotFound";
import RegisterPage from "../pages/auth/RegisterPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage";

export default function App() {
  const { isAuthenticated, signIn } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<LandingPage onEnter={signIn} />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/app" element={<Navigate to="/app/overview" replace />} />
      <Route path="/app/:page" element={isAuthenticated ? <DashboardApp /> : <Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
