import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, Save, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { USE_REMOTE_API } from "../services/resource";
import { fetchCurrentUser } from "../services/auth";

export default function ProfilePage({ onNotify }: { onNotify: (message: string) => void }) {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const initials = (user?.name ?? "DU").split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase();

  useEffect(() => {
    if (!USE_REMOTE_API) return;
    let active = true;
    fetchCurrentUser()
      .then(profile => {
        if (active && profile) { setName(profile.name); setEmail(profile.email); setPhone(profile.phone); }
      })
      .catch(() => { /* keep the local session values on failure */ });
    return () => { active = false; };
  }, []);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) { onNotify("Enter your full name."); return; }
    setBusy(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim(), phone_number: phone.trim() });
      onNotify("Profile updated.");
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : "We couldn't update your profile.");
    } finally {
      setBusy(false);
    }
  };

  return <>
    <section className="panel profile-hero">
      <div className="profile-hero-avatar">{initials}</div>
      <div>
        <h3>{user?.name ?? "Your profile"}</h3>
        <p>{user?.role ?? "—"} · Dilla University</p>
      </div>
      <span className="status-pill active-pill"><BadgeCheck size={14} /> Verified</span>
    </section>

    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading">
        <div><h3>Account details</h3><p>Update your personal information</p></div>
        <UserRound size={19} className="muted-icon" />
      </div>
      <form className="settings-list" noValidate onSubmit={save}>
        <label className="setting-row">
          <span><strong>Full name</strong><small>Shown across the workspace</small></span>
          <input value={name} onChange={event => setName(event.target.value)} />
        </label>
        <label className="setting-row">
          <span><strong>Email address</strong><small>Used for notifications and sign in</small></span>
          <input type="email" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        {USE_REMOTE_API && <label className="setting-row">
          <span><strong>Phone number</strong><small>Optional contact number</small></span>
          <input type="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+251 ..." />
        </label>}
        <div className="setting-row static">
          <span><strong>Role</strong><small>Assigned by your institution</small></span>
          <span className="meta-chip"><ShieldCheck size={13} /> {user?.role ?? "—"}</span>
        </div>
        <div className="panel-actions">
          <button type="submit" className="primary-btn" disabled={busy}>{busy ? <span className="inline-spinner" aria-hidden="true" /> : <Save size={16} />} {busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </section>
  </>;
}
