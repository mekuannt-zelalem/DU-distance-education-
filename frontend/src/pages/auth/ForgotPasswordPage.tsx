import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { forgotPasswordSchema } from "../../services/schemas";
import { USE_REMOTE_API } from "../../services/resource";
import { requestPasswordReset } from "../../services/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = forgotPasswordSchema.safeParse({ email });
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Enter a valid email address."); return; }
    setError("");
    setBusy(true);
    try {
      await requestPasswordReset(result.data.email);
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't send the reset link. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-page">
    <div className="auth-card panel">
      {sent ? <>
        <div className="auth-head">
          <span className="brand-mark"><CheckCircle2 size={22} /></span>
          <div><span className="eyebrow">CHECK YOUR INBOX</span><h1>Reset link sent</h1></div>
        </div>
        <p className="modal-description">If an account exists for <strong>{email}</strong>, a password reset link has been sent.{USE_REMOTE_API ? "" : " Offline preview — no email is delivered."}</p>
        <Link className="primary-btn wide" to="/"><ArrowLeft size={16} /> Back to sign in</Link>
      </> : <>
        <div className="auth-head">
          <span className="brand-mark"><KeyRound size={22} /></span>
          <div><span className="eyebrow">PASSWORD HELP</span><h1>Forgot your password?</h1></div>
        </div>
        <p className="modal-description">Enter the email linked to your account and we&apos;ll send a reset link.</p>
        <form noValidate onSubmit={submit}>
          <label className="field-label">Email address<input type="email" autoComplete="username" value={email} onChange={event => { setEmail(event.target.value); setError(""); }} placeholder="you@example.edu" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary-btn wide" disabled={busy}>{busy ? <span className="inline-spinner" aria-hidden="true" /> : <Mail size={16} />} {busy ? "Sending…" : "Send reset link"}</button>
        </form>
        <div className="auth-links">
          <Link to="/"><ArrowLeft size={14} /> Back to sign in</Link>
          <Link to="/register">Create an account</Link>
        </div>
      </>}
    </div>
  </div>;
}
