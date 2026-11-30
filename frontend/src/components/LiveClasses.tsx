import { useMemo, useState } from "react";
import { CalendarPlus, Clock3, Copy, ExternalLink, Play, Plus, Radio, Square, User, Video } from "lucide-react";
import type { LiveClass, Role } from "../types";
import { useAuth } from "../hooks/useAuth";
import { useLearningCourses, useLiveClasses } from "../hooks/useData";
import {
  buildJitsiJoinUrl, buildJitsiRoomName, endLiveClassSession, startLiveClassSession
} from "../services/learning";
import { CardSkeleton, DataError } from "./ui/DataState";
import Modal from "./ui/Modal";

const STAFF_ROLES: Role[] = [
  "Super Admin",
  "Instructor",
  "Distance Education Coordinator",
  "Department Head"
];

const tabs = ["All", "Live", "Upcoming", "Ended"];
const pillFor: Record<LiveClass["status"], string> = {
  Live: "live-pill",
  Upcoming: "pending-pill",
  Ended: "neutral-pill",
  Cancelled: "neutral-pill"
};

function defaultStartDatetime(): string {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  dt.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export default function LiveClasses({ onNotify }: { onNotify: (message: string) => void }) {
  const { role } = useAuth();
  const isStaff = role ? STAFF_ROLES.includes(role) : false;
  const { items: rows, isLoading, isError, refetch, create, update } = useLiveClasses();
  const { items: courseOptions } = useLearningCourses();

  const [tab, setTab] = useState("All");
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [scheduledAt, setScheduledAt] = useState(defaultStartDatetime);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [customRoom, setCustomRoom] = useState("");

  const [activeRoom, setActiveRoom] = useState<LiveClass | null>(null);
  const [endTarget, setEndTarget] = useState<LiveClass | null>(null);
  const [recordingUrl, setRecordingUrl] = useState("");

  const shown = useMemo(() => rows.filter(c => tab === "All" || c.status === tab), [rows, tab]);

  const submit = async () => {
    if (title.trim().length < 3) { onNotify("Enter a session title."); return; }
    const selected = courseOptions.find(c => String(c.courseId ?? c.id) === courseId);
    if (!selected) { onNotify("Select a course for this session."); return; }
    const courseCode = selected.code;
    const courseName = selected.name;
    const parsedDate = new Date(scheduledAt);
    const validDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const roomName = customRoom.trim()
      ? customRoom.trim().replace(/[^a-zA-Z0-9_-]+/g, "-")
      : buildJitsiRoomName(courseCode, title);
    const joinUrl = buildJitsiJoinUrl(roomName);

    const record: LiveClass = {
      id: `LIV-${rows.length + 7}`,
      title: title.trim(),
      course: courseName,
      courseId: Number(selected.courseId ?? selected.id),
      courseCode,
      instructor: selected.instructor || "You",
      scheduledStart: validDate.toISOString(),
      day: String(validDate.getDate()).padStart(2, "0"),
      month: validDate.toLocaleString("en-US", { month: "short" }).toUpperCase(),
      time: validDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
      duration: `${durationMinutes} min`,
      durationMinutes,
      platform: "Jitsi Meet",
      jitsiDomain: "meet.jit.si",
      jitsiRoomName: roomName,
      joinUrl,
      status: "Upcoming"
    };

    try {
      await create(record);
      setTitle("");
      setCustomRoom("");
      setShowNew(false);
      setTab("Upcoming");
      onNotify("Jitsi Meet live class scheduled.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Couldn't schedule the session. Please try again.");
    }
  };

  const handleStart = async (session: LiveClass) => {
    try {
      await startLiveClassSession(session.id);
      await update(session.id, { status: "Live" });
      onNotify(`"${session.title}" is now live.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not start session.");
    }
  };

  const handleEnd = async () => {
    if (!endTarget) return;
    try {
      await endLiveClassSession(endTarget.id, recordingUrl.trim() || undefined);
      await update(endTarget.id, {
        status: "Ended",
        ...(recordingUrl.trim() ? { recordingUrl: recordingUrl.trim() } : {})
      });
      setEndTarget(null);
      setRecordingUrl("");
      onNotify("Session marked as ended.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not end session.");
    }
  };

  const joinRoomUrl = (session: LiveClass) =>
    session.joinUrl || buildJitsiJoinUrl(session.jitsiRoomName || buildJitsiRoomName(session.courseCode, session.title), session.jitsiDomain);

  const copyRoomLink = async (session: LiveClass) => {
    const url = joinRoomUrl(session);
    try {
      await navigator.clipboard.writeText(url);
      onNotify("Jitsi meeting link copied.");
    } catch {
      onNotify(url);
    }
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat accent-green"><span>Live now</span><strong>{rows.filter(c => c.status === "Live").length}</strong><small>In session</small></div>
      <div className="mini-stat accent-blue"><span>Upcoming</span><strong>{rows.filter(c => c.status === "Upcoming").length}</strong><small>Scheduled sessions</small></div>
      <div className="mini-stat"><span>Recordings</span><strong>{rows.filter(c => c.status === "Ended").length}</strong><small>Available to replay</small></div>
      <div className="mini-stat accent-amber"><span>Platform</span><strong>Jitsi</strong><small>Integrated virtual rooms</small></div>
    </div>

    <div className="panel">
      <div className="table-toolbar">
        <div><h3>Live classrooms</h3><p>Schedule and join Jitsi Meet virtual classrooms</p></div>
        {isStaff && (
          <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Schedule class</button>
        )}
      </div>
      <div className="table-filters"><div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div></div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <CardSkeleton count={4} /> : <div className="live-grid">
        {shown.map(c => <article className={`live-card live-card-${c.status.toLowerCase()}`} key={c.id}>
          <div className={`live-when ${c.status === "Live" ? "live-now" : ""}`}>
            <b>{c.day}</b>
            <span>{c.month}</span>
            {c.status === "Live" && <i className="live-pulse" aria-hidden="true" />}
          </div>
          <div className="live-body">
            <div className="live-title-row">
              <h4>{c.title}</h4>
              <span className="live-course-code">{c.courseCode}</span>
            </div>
            <p>{c.course} · {c.instructor}</p>
            <div className="live-meta">
              <span className="meta-chip"><Clock3 size={13} /> {c.time} · {c.duration}</span>
              <span className="meta-chip"><User size={13} /> {c.platform}</span>
              {c.jitsiRoomName && <span className="meta-chip"><Video size={13} /> {c.jitsiRoomName}</span>}
            </div>
          </div>
          <div className="live-action">
            <span className={`status-pill ${pillFor[c.status]}`}>{c.status}</span>
            <div className="live-btn-group">
              {isStaff && c.status === "Upcoming" && (
                <button className="secondary-btn slim" onClick={() => void handleStart(c)}>
                  <Radio size={14} /> Start live
                </button>
              )}
              {isStaff && c.status === "Live" && (
                <button className="secondary-btn slim" onClick={() => { setEndTarget(c); setRecordingUrl(c.recordingUrl ?? ""); }}>
                  <Square size={13} /> End
                </button>
              )}
              {c.status === "Ended" ? (
                c.recordingUrl ? (
                  <a className="secondary-btn slim" href={c.recordingUrl} target="_blank" rel="noreferrer">
                    <Play size={14} /> Replay
                  </a>
                ) : (
                  <button className="secondary-btn slim" onClick={() => onNotify(`No recording URL attached to "${c.title}" yet.`)}>
                    <Play size={14} /> Replay
                  </button>
                )
              ) : (
                <button className="primary-btn slim" onClick={() => setActiveRoom(c)}>
                  {c.status === "Live" ? <><Radio size={14} /> Join now</> : <><CalendarPlus size={14} /> Open room</>}
                </button>
              )}
            </div>
          </div>
        </article>)}
        {shown.length === 0 && <p className="empty-cell">No sessions in this view.</p>}
      </div>}
    </div>

    {showNew && <Modal
      eyebrow="JITSI MEET CLASSROOM"
      title="Schedule live class"
      description="Create a Jitsi Meet virtual classroom session for a course."
      onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={() => void submit()}><Plus size={16} /> Schedule</button></>}
    >
      <label className="field-label">Session title
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Exam revision workshop" />
      </label>
      <label className="field-label">Course
        <select value={courseId} onChange={e => setCourseId(e.target.value)}>
          <option value="">Select a course…</option>
          {courseOptions.map(c => <option key={String(c.courseId ?? c.id)} value={String(c.courseId ?? c.id)}>{c.code} · {c.name}</option>)}
        </select>
      </label>
      <div className="form-row-2">
        <label className="field-label">Start date & time
          <input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} />
        </label>
        <label className="field-label">Duration (minutes)
          <input type="number" min={15} max={480} value={durationMinutes} onChange={e => setDurationMinutes(Number(e.target.value) || 60)} />
        </label>
      </div>
      <label className="field-label">Jitsi room name (optional — auto-generated if blank)
        <input value={customRoom} onChange={e => setCustomRoom(e.target.value)} placeholder="e.g. du-dems-cs301-revision" />
      </label>
    </Modal>}

    {activeRoom && (
      <Modal
        eyebrow={`JITSI MEET · ${activeRoom.courseCode}`}
        title={activeRoom.title}
        description={`Room: ${joinRoomUrl(activeRoom)} · ${activeRoom.time} (${activeRoom.duration})`}
        onClose={() => setActiveRoom(null)}
        footer={<>
          <button className="secondary-btn" onClick={() => void copyRoomLink(activeRoom)}>
            <Copy size={14} /> Copy link
          </button>
          <a className="primary-btn" href={joinRoomUrl(activeRoom)} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> Open in new tab
          </a>
        </>}
      >
        <div className="jitsi-frame-wrap">
          <iframe
            title={`Jitsi classroom: ${activeRoom.title}`}
            src={joinRoomUrl(activeRoom)}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="jitsi-frame"
          />
        </div>
      </Modal>
    )}

    {endTarget && (
      <Modal
        eyebrow="END SESSION"
        title={`End "${endTarget.title}"`}
        description="Mark the live session as ended and optionally attach a recording URL."
        onClose={() => setEndTarget(null)}
        footer={<>
          <button className="secondary-btn" onClick={() => setEndTarget(null)}>Cancel</button>
          <button className="primary-btn" onClick={() => void handleEnd()}>End session</button>
        </>}
      >
        <label className="field-label">Recording URL (optional)
          <input
            type="url"
            value={recordingUrl}
            onChange={e => setRecordingUrl(e.target.value)}
            placeholder="https://..."
          />
        </label>
      </Modal>
    )}
  </>;
}
