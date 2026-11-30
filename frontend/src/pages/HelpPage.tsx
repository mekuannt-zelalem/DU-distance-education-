import { BookOpen, CircleHelp, LifeBuoy, Mail, MessageSquare, Phone } from "lucide-react";

const SUPPORT_EMAIL = "support@dudems.edu";
const SUPPORT_PHONE = "+251460000000";

const faqs = [
  { q: "How do I join a live class?", a: "Open Live classes from the sidebar, then choose a session that is Live or Upcoming and select Join now or Register." },
  { q: "Where can I see my results?", a: "Results appear under Grades & results once your instructor publishes them. Pending results are marked clearly." },
  { q: "How do I submit an assignment?", a: "Open Assignments, pick the task and use the submit action before the due date shown on the card." },
  { q: "Who do I contact for payment issues?", a: "Use the Finance module to review invoices and their status, then contact the finance office for anything outstanding." }
];

export default function HelpPage() {
  return <>
    <section className="panel">
      <div className="panel-heading">
        <div><h3>Frequently asked questions</h3><p>Quick answers to common tasks</p></div>
        <CircleHelp size={19} className="muted-icon" />
      </div>
      <div className="faq-list">
        {faqs.map(item => <details className="faq-item" key={item.q}>
          <summary><BookOpen size={16} /> {item.q}</summary>
          <p>{item.a}</p>
        </details>)}
      </div>
    </section>

    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading">
        <div><h3>Contact support</h3><p>We&apos;re here to help during working hours</p></div>
        <LifeBuoy size={19} className="muted-icon" />
      </div>
      <div className="support-grid">
        <a className="support-card" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Live chat request")}`}>
          <span className="quick-icon q-blue"><MessageSquare size={18} /></span>
          <span><strong>Live chat</strong><small>Mon–Fri, 8:30–17:30</small></span>
        </a>
        <a className="support-card" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Support request")}`}>
          <span className="quick-icon q-green"><Mail size={18} /></span>
          <span><strong>Email support</strong><small>{SUPPORT_EMAIL}</small></span>
        </a>
        <a className="support-card" href={`tel:${SUPPORT_PHONE}`}>
          <span className="quick-icon q-purple"><Phone size={18} /></span>
          <span><strong>Call the help desk</strong><small>+251 46 000 0000</small></span>
        </a>
      </div>
    </section>
  </>;
}
