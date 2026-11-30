import { useState, type FormEvent } from "react";
import { GraduationCap, ShieldCheck, UserRound, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Role } from "../../types";
import { IMG } from "../../services/mockData";
import { loginSchema } from "../../services/schemas";
import { USE_REMOTE_API } from "../../services/resource";
import { useAuth } from "../../hooks/useAuth";

type LoginModalProps = {
  onClose: () => void;
};

export default function LoginModal({ onClose }: LoginModalProps) {
  const navigate = useNavigate();
  const { signInWithCredentials } = useAuth();
  const [role, setRole] = useState<Role>("Student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = loginSchema.safeParse({ email, password, role });
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Please check your details."); return; }
    setError("");
    setBusy(true);
    try {
      await signInWithCredentials(result.data.email, result.data.password, result.data.role);
      onClose();
      navigate("/app/overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop login-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <aside className="login-visual">
          <img src={IMG.login} alt="Students studying in a modern university library" />
          <div className="login-visual-overlay" />
          <div className="login-visual-copy">
            <span className="login-visual-mark"><GraduationCap size={22} /></span>
            <strong>Dilla University</strong>
            <p>Distance Education Management System</p>
          </div>
        </aside>
        <div className="login-form-panel">
          <div className="modal-head">
            <div><span className="eyebrow">WELCOME TO DU-DEMS</span><h2 id="login-title">Sign in to your portal</h2></div>
            <button className="icon-btn" aria-label="Close sign in" onClick={onClose}><X size={19} /></button>
          </div>
          <p className="modal-description">{USE_REMOTE_API ? "Sign in with your DU-DEMS account to access your dashboard." : "Select a role and enter any valid email with a password to open its dashboard."}</p>
          <form noValidate onSubmit={handleSubmit}>
            <label className="field-label">Email address<input type="email" autoComplete="username" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.edu" /></label>
            <label className="field-label">Password<input type="password" autoComplete="current-password" value={password} onChange={event => { setPassword(event.target.value); setError(""); }} placeholder="Enter your password" /></label>
            <label className="field-label">Sign in as<select value={role} onChange={event => setRole(event.target.value as Role)}>
              <option value="Student">Student</option><option value="Instructor">Instructor</option><option value="Super Admin">Administrator</option><option value="Registrar">Registrar</option><option value="Finance Officer">Finance Officer</option>
            </select></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="demo-login-note"><ShieldCheck size={15} /><span>{USE_REMOTE_API ? "Credentials are verified by the DU-DEMS server." : "Offline preview. Credentials stay on this device and are not sent to a server."}</span></div>
            <div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button type="submit" className="primary-btn" disabled={busy}>{busy ? <span className="inline-spinner" aria-hidden="true" /> : <UserRound size={16} />} {busy ? "Signing in…" : "Sign in"}</button></div>
            <div className="auth-modal-links">
              <Link to="/register" onClick={onClose}>Create an account</Link>
              <Link to="/forgot-password" onClick={onClose}>Forgot password?</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
