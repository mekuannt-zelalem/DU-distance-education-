import { useEffect, useState, type FormEvent } from "react";
import { Bell, Globe, KeyRound, Moon, Save, ShieldCheck } from "lucide-react";
import { USE_REMOTE_API } from "../services/resource";
import { changePassword } from "../services/auth";
import { applyPreferences, loadPreferences, savePreferences, type Preferences } from "../services/preferences";

export default function SettingsPage({ onNotify }: { onNotify: (message: string) => void }) {
  const [prefs, setPrefs] = useState<Preferences>(() => loadPreferences());
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  // Re-apply the stored preferences whenever this page mounts.
  useEffect(() => { applyPreferences(prefs); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (patch: Partial<Preferences>) => setPrefs(prev => ({ ...prev, ...patch }));

  const save = () => {
    savePreferences(prefs);
    onNotify("Preferences saved.");
  };

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (next.length < 8) { setPwError("New password must be at least 8 characters."); return; }
    if (next !== confirm) { setPwError("The two passwords do not match."); return; }
    setPwError("");
    setPwBusy(true);
    try {
      await changePassword(current, next);
      setCurrent(""); setNext(""); setConfirm("");
      onNotify("Password updated.");
    } catch (cause) {
      setPwError(cause instanceof Error ? cause.message : "We couldn't update your password.");
    } finally {
      setPwBusy(false);
    }
  };

  return <>
    <section className="panel">
      <div className="panel-heading">
        <div><h3>Notifications</h3><p>Choose how DU-DEMS keeps you informed</p></div>
        <Bell size={19} className="muted-icon" />
      </div>
      <div className="settings-list">
        <label className="setting-row">
          <span><strong>Email notifications</strong><small>Updates about courses, grades and announcements</small></span>
          <input type="checkbox" checked={prefs.emailUpdates} onChange={event => update({ emailUpdates: event.target.checked })} />
        </label>
        <label className="setting-row">
          <span><strong>Push notifications</strong><small>Live class reminders and deadlines</small></span>
          <input type="checkbox" checked={prefs.pushUpdates} onChange={event => update({ pushUpdates: event.target.checked })} />
        </label>
      </div>
    </section>

    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading">
        <div><h3>Appearance & language</h3><p>Personalise your workspace</p></div>
        <Globe size={19} className="muted-icon" />
      </div>
      <div className="settings-list">
        <label className="setting-row">
          <span><strong>Language</strong><small>Display language for the interface</small></span>
          <select value={prefs.language} onChange={event => update({ language: event.target.value })}><option>English</option><option>አማርኛ (Amharic)</option></select>
        </label>
        <label className="setting-row">
          <span><strong>Compact layout</strong><small>Show more rows on each screen</small></span>
          <input type="checkbox" checked={prefs.density === "compact"} onChange={event => {
            const density = event.target.checked ? "compact" : "comfortable";
            update({ density });
            savePreferences({ ...prefs, density });
          }} />
        </label>
        <label className="setting-row">
          <span><strong><Moon size={14} /> Dark mode</strong><small>Use a darker palette, easier on the eyes</small></span>
          <input type="checkbox" checked={prefs.theme === "dark"} onChange={event => {
            const theme = event.target.checked ? "dark" : "light";
            update({ theme });
            savePreferences({ ...prefs, theme });
          }} />
        </label>
      </div>
      <div className="panel-actions">
        <button className="primary-btn" onClick={save}><Save size={16} /> Save preferences</button>
      </div>
    </section>

    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading">
        <div><h3>Account security</h3><p>Change the password used to sign in</p></div>
        <ShieldCheck size={19} className="muted-icon" />
      </div>
      {USE_REMOTE_API ? <form className="settings-list" noValidate onSubmit={submitPassword}>
        <label className="setting-row">
          <span><strong>Current password</strong><small>Confirm your existing password</small></span>
          <input type="password" autoComplete="current-password" value={current} onChange={event => { setCurrent(event.target.value); setPwError(""); }} />
        </label>
        <label className="setting-row">
          <span><strong>New password</strong><small>At least 8 characters</small></span>
          <input type="password" autoComplete="new-password" value={next} onChange={event => { setNext(event.target.value); setPwError(""); }} />
        </label>
        <label className="setting-row">
          <span><strong>Confirm new password</strong><small>Re-enter your new password</small></span>
          <input type="password" autoComplete="new-password" value={confirm} onChange={event => { setConfirm(event.target.value); setPwError(""); }} />
        </label>
        {pwError && <p className="form-error" role="alert">{pwError}</p>}
        <div className="panel-actions">
          <button type="submit" className="primary-btn" disabled={pwBusy}>{pwBusy ? <span className="inline-spinner" aria-hidden="true" /> : <KeyRound size={16} />} {pwBusy ? "Updating…" : "Update password"}</button>
        </div>
      </form> : <div className="settings-list">
        <div className="setting-row static">
          <span><strong>Password changes</strong><small>Available when the portal is connected to the DU-DEMS server</small></span>
          <span className="meta-chip"><KeyRound size={13} /> Server required</span>
        </div>
      </div>}
    </section>
  </>;
}
