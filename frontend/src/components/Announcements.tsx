import { useMemo, useState } from "react";
import { Megaphone, Pin, PinOff, Plus, Users } from "lucide-react";
import type { Announcement } from "../types";
import { useAnnouncements } from "../hooks/useData";
import { CardSkeleton, DataError } from "./ui/DataState";
import Modal from "./ui/Modal";

const audiences = ["All users", "Students", "Instructors", "Students & instructors", "Staff"];

export default function Announcements({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create: createAnnouncement, update } = useAnnouncements();
  const [filter, setFilter] = useState("All");
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState(audiences[0]);

  const shown = useMemo(() => {
    const list = filter === "All" ? rows : filter === "Pinned" ? rows.filter(a => a.pinned) : rows.filter(a => a.audience === filter);
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [rows, filter]);

  const togglePin = (id: string) => {
    const target = rows.find(a => a.id === id);
    void update(id, { pinned: !target?.pinned }).catch(() => onNotify("Couldn't update the pin. Please try again."));
    onNotify("Announcement pin updated.");
  };

  const create = () => {
    if (title.trim().length < 3) { onNotify("Enter an announcement title."); return; }
    if (body.trim().length < 5) { onNotify("Enter the announcement message."); return; }
    const record: Announcement = { id: `ANN-${rows.length + 6}`, title: title.trim(), body: body.trim(), audience, author: "You", date: "Today", pinned: false };
    void createAnnouncement(record).catch(() => onNotify("Couldn't publish the announcement. Please try again."));
    setTitle(""); setBody(""); setShowNew(false); setFilter("All");
    onNotify("Announcement published.");
  };

  return <>
    <div className="panel">
      <div className="table-toolbar">
        <div><h3>Announcements</h3><p>Share important updates with students and staff</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> New announcement</button>
      </div>
      <div className="table-filters">
        <div className="tabs">{["All", "Pinned", "Students", "Instructors"].map(t => <button className={filter === t ? "tab-active" : ""} key={t} onClick={() => setFilter(t)}>{t}</button>)}</div>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <CardSkeleton count={4} /> : <div className="announce-grid">
        {shown.map(a => <article className={`announce-card ${a.pinned ? "pinned" : ""}`} key={a.id}>
          <div className="announce-head">
            <span className={`status-pill ${a.pinned ? "active-pill" : "neutral-pill"}`}>{a.pinned ? "Pinned" : "Update"}</span>
            <button className="icon-btn" aria-label={a.pinned ? "Unpin announcement" : "Pin announcement"} onClick={() => togglePin(a.id)}>{a.pinned ? <PinOff size={16} /> : <Pin size={16} />}</button>
          </div>
          <h4>{a.title}</h4>
          <p>{a.body}</p>
          <div className="announce-foot"><Users size={14} /> <span>{a.audience}</span><span className="dot-sep">·</span><span>{a.author}</span><span className="dot-sep">·</span><span>{a.date}</span></div>
        </article>)}
        {shown.length === 0 && <p className="empty-cell">No announcements in this view.</p>}
      </div>}
      <div className="table-bottom"><span>{shown.length} of {rows.length} announcements</span><span className="table-hint"><Megaphone size={14} /> Visible to the selected audience</span></div>
    </div>

    {showNew && <Modal eyebrow="COMMUNICATION" title="New announcement" description="Share an update with students and staff." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={create}><Megaphone size={16} /> Publish</button></>}>
      <label className="field-label">Title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Semester results published" /></label>
      <label className="field-label">Message<textarea className="textarea" value={body} onChange={e => setBody(e.target.value)} rows={4} placeholder="Write your announcement..." /></label>
      <label className="field-label">Audience<select value={audience} onChange={e => setAudience(e.target.value)}>{audiences.map(a => <option key={a}>{a}</option>)}</select></label>
    </Modal>}
  </>;
}
