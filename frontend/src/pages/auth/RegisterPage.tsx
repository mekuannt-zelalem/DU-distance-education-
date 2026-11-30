import { useState, type FormEvent } from "react";
import { ArrowRight, GraduationCap, UserPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Role } from "../../types";
import { ROLE_VALUES, registerSchema } from "../../services/schemas";
import { USE_REMOTE_API } from "../../services/resource";
import { registerAccount } from "../../services/auth";
import { useAuth } from "../../hooks/useAuth";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { signInWithCredentials, isAuthenticated } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("Student");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = registerSchema.safeParse({ name, email, password, role });
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Please check your details."); return; }
    setError("");
    setBusy(true);
    try {
      if (USE_REMOTE_API) await registerAccount(result.data.name, result.data.email, result.data.password, result.data.role);
      await signInWithCredentials(result.data.email, result.data.password, result.data.role, result.data.name);
      navigate("/app/overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-page">
    <div className="auth-card panel">
      <div className="auth-head">
        <span className="brand-mark"><GraduationCap size={22} /></span>
        <div><span className="eyebrow">CREATE YOUR ACCOUNT</span><h1>{isAuthenticated ? "Switch account" : "Join DU-DEMS"}</h1></div>
      </div>
      <p className="modal-description">{USE_REMOTE_API ? "Create your DU-DEMS account to get started." : "Your account is created on this device — no data is sent to a server."}</p>
      <form noValidate onSubmit={submit}>
        <label className="field-label">Full name<input value={name} onChange={event => { setName(event.target.value); setError(""); }} placeholder="e.g. Selamawit Bekele" /></label>
        <label className="field-label">Email address<input type="email" autoComplete="username" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.edu" /></label>
        <label className="field-label">Password<input type="password" autoComplete="new-password" value={password} onChange={event => { setPassword(event.target.value); setError(""); }} placeholder="At least 8 characters" /></label>
        <label className="field-label">Register as<select value={role} disabled={USE_REMOTE_API} onChange={event => setRole(event.target.value as Role)}>{(USE_REMOTE_API ? ["Student"] : ROLE_VALUES).map(value => <option key={value}>{value}</option>)}</select></label>
        {USE_REMOTE_API && <p className="field-hint">Student accounts are self-service. Staff roles are created by a university administrator.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="primary-btn wide" disabled={busy}>{busy ? <span className="inline-spinner" aria-hidden="true" /> : <UserPlus size={16} />} {busy ? "Creating account…" : "Create account"}</button>
      </form>
      <div className="auth-links">
        <Link to="/">Already have an account? Sign in <ArrowRight size={14} /></Link>
        <Link to="/forgot-password">Forgot password?</Link>
      </div>
    </div>
  </div>;
}
