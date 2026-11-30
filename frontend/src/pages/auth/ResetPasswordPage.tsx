import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { confirmPasswordReset } from "../../services/auth";

/** Landing page for the password-reset link emailed by the backend. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const linkValid = Boolean(uid && token);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (password !== confirm) { setError("The two passwords do not match."); return; }
    setError("");
    setBusy(true);
    try {
      await confirmPasswordReset(uid, token, password);
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't reset your password. Please request a new link.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-page">
    <div className="auth-card panel">
      {done ? <>
        <div className="auth-head">
          <span className="brand-mark"><CheckCircle2 size={22} /></span>
          <div><span className="eyebrow">ALL SET</span><h1>Password updated</h1></div>
        </div>
        <p className="modal-description">Your password has been changed. You can now sign in with your new password.</p>
        <Link className="primary-btn wide" to="/"><ArrowLeft size={16} /> Back to sign in</Link>
      </> : <>
        <div className="auth-head">
          <span className="brand-mark"><KeyRound size={22} /></span>
          <div><span className="eyebrow">RESET PASSWORD</span><h1>Choose a new password</h1></div>
        </div>
        {linkValid ? <>
          <p className="modal-description">Enter a new password for your DU-DEMS account.</p>
          <form noValidate onSubmit={submit}>
            <label className="field-label">New password<input type="password" autoComplete="new-password" value={password} onChange={event => { setPassword(event.target.value); setError(""); }} placeholder="At least 8 characters" /></label>
            <label className="field-label">Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={event => { setConfirm(event.target.value); setError(""); }} placeholder="Re-enter your new password" /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="primary-btn wide" disabled={busy}>{busy ? <span className="inline-spinner" aria-hidden="true" /> : <KeyRound size={16} />} {busy ? "Updating…" : "Update password"}</button>
          </form>
        </> : <>
          <p className="modal-description" role="alert"><ShieldAlert size={16} /> This reset link is invalid or incomplete. Please request a new password reset link.</p>
          <Link className="primary-btn wide" to="/forgot-password">Request a new link</Link>
        </>}
        <div className="auth-links">
          <Link to="/"><ArrowLeft size={14} /> Back to sign in</Link>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
      </>}
    </div>
  </div>;
}
