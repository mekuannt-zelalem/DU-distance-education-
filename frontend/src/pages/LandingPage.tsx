import { useEffect, useMemo, useState, type ImgHTMLAttributes } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, Award, BookOpen, Building2, CalendarClock, ChartNoAxesCombined,
  Check, CheckCircle2, ChevronDown, Clock3, Compass, GraduationCap, HelpCircle,
  Layers, Menu, Quote, Radio, Search, ShieldCheck, Sparkles, Star, UserPlus, Users, Video
} from "lucide-react";
import type { Role } from "../types";
import { liveClasses, programs } from "../services/academics";
import { courses as mockCourses, IMG } from "../services/mockData";
import { api } from "../services/api";
import { USE_REMOTE_API } from "../services/resource";
import LoginModal from "./auth/LoginModal";

const FALLBACK_IMG = "/images/distance-learning.jpg";

function SafeImg({ src, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      src={src}
      alt={alt}
      {...rest}
      onError={e => {
        if (e.currentTarget.dataset.fallbackApplied) return;
        e.currentTarget.dataset.fallbackApplied = "true";
        e.currentTarget.src = FALLBACK_IMG;
      }}
    />
  );
}

const gallery = [
  { src: IMG.campus, alt: "Aerial view of a modern university campus", tag: "Campus & community", cls: "g-large" },
  { src: IMG.library, alt: "Students studying in a bright university library", tag: "Focused study", cls: "" },
  { src: IMG.onlineClass, alt: "A student attending an online university class", tag: "Online classrooms", cls: "" },
  { src: IMG.graduation, alt: "Graduates celebrating at a university ceremony", tag: "Graduation day", cls: "g-wide" },
  { src: IMG.collaboration, alt: "Two students collaborating on a laptop", tag: "Peer collaboration", cls: "" }
];

const steps = [
  { num: "01", icon: UserPlus, img: IMG.enroll, title: "Enrol with ease", text: "Create your profile, pick an accredited programme and submit your enrollment online in minutes." },
  { num: "02", icon: BookOpen, img: IMG.learn, title: "Learn your way", text: "Stream recorded lectures, download study guides, join Jitsi live classes and track unit progress." },
  { num: "03", icon: GraduationCap, img: IMG.grow, title: "Graduate with confidence", text: "Complete assignments and exams, monitor approved grades and earn your Dilla University credential." }
];

const testimonials = [
  { quote: "The online classes fit perfectly around my work. I never thought distance learning could feel this connected.", name: "Hana Bekele", role: "Computer Science · Year 2", img: IMG.portrait1 },
  { quote: "Everything I need — materials, deadlines and grades — lives in one place. It keeps me organised and motivated.", name: "Dawit Alemu", role: "Economics · Year 3", img: IMG.portrait2 },
  { quote: "As an instructor, the platform makes it easy to reach every learner, wherever they are studying from.", name: "Martha Tesfaye", role: "Instructor · Management", img: IMG.portrait3 }
];

type PortalPreview = {
  role: Role;
  badge: string;
  headline: string;
  summary: string;
  highlights: string[];
  metrics: { label: string; value: string }[];
};

const portalPreviews: PortalPreview[] = [
  {
    role: "Student",
    badge: "LEARNER WORKSPACE",
    headline: "Your courses, live classrooms & progress in one view",
    summary: "Access course units, resume video lectures where you left off, join Jitsi Meet classes and monitor published grades.",
    highlights: ["Self-paced unit progress & video resume", "One-click Jitsi Meet live classroom join", "Assignment submissions, exams & fee status"],
    metrics: [{ label: "Active courses", value: "4" }, { label: "Avg progress", value: "62%" }, { label: "Upcoming live", value: "3" }]
  },
  {
    role: "Instructor",
    badge: "TEACHING STUDIO",
    headline: "Publish units, upload media & run live sessions",
    summary: "Structure courses into learning units, upload validated videos and slides, host Jitsi sessions and grade submissions.",
    highlights: ["Validated video & document uploads", "Schedule and launch Jitsi classrooms", "Submit continuous assessment & exam grades"],
    metrics: [{ label: "Courses taught", value: "3" }, { label: "Learners reached", value: "214" }, { label: "Pending grading", value: "18" }]
  },
  {
    role: "Distance Education Coordinator",
    badge: "OPERATIONS HUB",
    headline: "Coordinate programmes, schedules & learner engagement",
    summary: "Oversee cross-department course delivery, live classroom timetables, enrollments and institutional analytics.",
    highlights: ["University-wide live class oversight", "Enrollment & course readiness tracking", "Department completion & attendance insights"],
    metrics: [{ label: "Departments", value: "4" }, { label: "Active offerings", value: "18" }, { label: "Satisfaction", value: "96%" }]
  },
  {
    role: "Registrar",
    badge: "ACADEMIC RECORDS",
    headline: "Manage admissions, enrollments & official grade approval",
    summary: "Verify student records, approve course registrations, publish vetted results and audit academic progression.",
    highlights: ["Student registry & status controls", "Enrollment approval & waitlisting", "Audited grade approval & publishing"],
    metrics: [{ label: "Enrolled learners", value: "1,620" }, { label: "Pending requests", value: "14" }, { label: "Programs", value: "6" }]
  },
  {
    role: "Finance Officer",
    badge: "BILLING & VERIFICATION",
    headline: "Track tuition invoices & verify student payments",
    summary: "Issue semester invoices, verify bank/mobile payment receipts with full audit trails and reconcile revenue.",
    highlights: ["Separate Invoice & Payment tracking", "Receipt verification & overdue alerts", "Institutional finance summary reports"],
    metrics: [{ label: "Verified invoices", value: "92%" }, { label: "Pending checks", value: "7" }, { label: "Active terms", value: "2" }]
  },
  {
    role: "Super Admin",
    badge: "INSTITUTIONAL ADMIN",
    headline: "Full oversight across academics, users & security",
    summary: "Monitor all 7 role workspaces, manage departments and users, inspect audit logs and review university-wide reports.",
    highlights: ["Role-based access across all modules", "Immutable audit trail for sensitive actions", "Real-time institutional KPIs"],
    metrics: [{ label: "Modules", value: "16" }, { label: "User roles", value: "7" }, { label: "System health", value: "99.9%" }]
  }
];

const faqs = [
  {
    q: "How do distance education classes work on DU-DEMS?",
    a: "Each course combines structured self-paced units (lecture videos, PDFs, and slides with automatic progress tracking) with scheduled Jitsi Meet live classrooms so you can interact directly with instructors."
  },
  {
    q: "Can I study around a full-time job or regional schedule?",
    a: "Yes. Recorded materials and assignments remain accessible 24/7, and your video playback position and unit completion are saved automatically whenever you pause or finish a lesson."
  },
  {
    q: "How are grades, attendance, and tuition verified?",
    a: "Attendance in live sessions is tracked separately from video progress. Grades go through Department Head/Registrar approval before publishing, and Finance Officers verify payments against issued invoices with full audit logs."
  },
  {
    q: "How do I test the different dashboards right now?",
    a: "Use the Interactive Role Switcher above or click 'Explore the portals' / 'Sign in' to open the Student, Instructor, Coordinator, Registrar, Department Head, Finance Officer, or Super Admin dashboards."
  }
];

const filterOptions = ["All", "Undergraduate", "Postgraduate", "Computer Science", "Management", "Accounting", "Economics"];

export default function LandingPage({ onEnter }: { onEnter: (role: Role) => void }) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  const [programFilter, setProgramFilter] = useState("All");
  const [programQuery, setProgramQuery] = useState("");
  const [activePortalRole, setActivePortalRole] = useState<Role>("Student");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeSection, setActiveSection] = useState("home");
  const [featuredCourses, setFeaturedCourses] = useState<{ code: string; name: string; dept: string; students: number }[]>(mockCourses);

  // Public catalogue pulls live courses from the API when remote mode is on.
  useEffect(() => {
    if (!USE_REMOTE_API) return;
    api.get<Array<Record<string, unknown>>>("/courses/")
      .then(({ data }) => {
        const rows = (Array.isArray(data) ? data : []).slice(0, 8).map(c => ({
          code: String(c.code ?? ""),
          name: String(c.title ?? ""),
          dept: String(c.department_name ?? ""),
          students: Number(c.students) || 0
        })).filter(c => c.code && c.name);
        if (rows.length) setFeaturedCourses(rows);
      })
      .catch(() => { /* keep the fallback list */ });
  }, []);

  // Scroll-spy: highlight the nav item for the section in view.
  useEffect(() => {
    const ids = ["home", "programs", "portals", "campus", "learning", "faq"];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      }
    }, { rootMargin: "-35% 0px -55% 0px" });
    ids.forEach(id => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, []);

  const enterPortal = (role: Role) => {
    // Remote mode needs a real API token, so portal entry points open sign-in instead.
    if (USE_REMOTE_API) { setMobileMenuOpen(false); setLoginOpen(true); return; }
    onEnter(role); navigate("/app/overview");
  };
  const goToPortal = () => { setMobileMenuOpen(false); enterPortal("Super Admin"); };

  const upcomingLive = liveClasses.filter(c => c.status === "Live" || c.status === "Upcoming").slice(0, 2);

  const filteredPrograms = useMemo(() => {
    const q = programQuery.trim().toLowerCase();
    return programs.filter(p => {
      const matchesFilter =
        programFilter === "All" ||
        p.level === programFilter ||
        p.department === programFilter;
      const matchesQuery =
        !q ||
        `${p.name} ${p.department} ${p.level} ${p.duration}`.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [programFilter, programQuery]);

  const activePortal = portalPreviews.find(p => p.role === activePortalRole) ?? portalPreviews[0];

  return <div className="landing-page">
    <header className="landing-header-wrap">
      <div className="landing-header">
        <a href="#home" className="landing-brand" aria-label="DU-DEMS home">
          <span className="landing-brand-mark"><GraduationCap size={24} /></span>
          <span><strong>DU-DEMS</strong><small>DILLA UNIVERSITY</small></span>
        </a>
        <button className="landing-menu-toggle" aria-label="Toggle navigation" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><Menu size={21} /></button>
        <nav className={`landing-nav ${mobileMenuOpen ? "landing-nav-open" : ""}`} aria-label="Main navigation">
          {([["programs", "Programs"], ["portals", "Portals"], ["campus", "Campus"], ["learning", "Learning"], ["faq", "FAQ"]] as const).map(([id, label]) =>
            <a key={id} href={`#${id}`} className={activeSection === id ? "is-active" : ""} onClick={() => setMobileMenuOpen(false)}>{label}</a>
          )}
          <Link className="landing-nav-link-btn" to="/register" onClick={() => setMobileMenuOpen(false)}>Apply</Link>
          <button className="landing-nav-cta" onClick={() => { setMobileMenuOpen(false); setLoginOpen(true); }}>Sign in <ArrowRight size={15} /></button>
        </nav>
      </div>
    </header>

    <main>
      <section className="landing-hero" id="home">
        <div className="landing-hero-content">
          <div className="landing-kicker"><span /> DISTANCE LEARNING, CONNECTED</div>
          <h1>Learning without<br /><em>distance.</em></h1>
          <p className="landing-lede">Your university, your classroom, your next opportunity. Study accredited undergraduate and postgraduate programmes through Dilla University&apos;s connected digital campus.</p>
          <div className="landing-hero-actions">
            <button className="landing-primary" onClick={goToPortal}>Explore the portals <ArrowRight size={17} /></button>
            <a className="landing-secondary" href="#programs"><span><Compass size={16} /></span> Browse programmes</a>
            <button className="landing-ghost-btn" onClick={() => setLoginOpen(true)}>Portal sign in</button>
          </div>
          <div className="hero-quick-badges">
            <span><ShieldCheck size={14} /> Accredited university curriculum</span>
            <span><Video size={14} /> Live Jitsi classrooms</span>
            <span><Layers size={14} /> Self-paced units &amp; progress</span>
          </div>
          <div className="landing-trust">
            <div className="landing-avatar-stack"><span>AT</span><span>HB</span><span>MT</span><span>+12k</span></div>
            <p><strong>A growing learning community</strong><br />Connecting learners, instructors and academic offices across every region.</p>
          </div>
        </div>

        <div className="landing-hero-visual" aria-label="Students learning together">
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-image-frame">
            <SafeImg className="hero-education-image" src={IMG.hero} alt="University students learning online together on campus" />
            <div className="hero-image-shade" />
            <div className="hero-photo-caption">
              <span><GraduationCap size={18} /></span>
              <div><small>LEARNING, TOGETHER</small><strong>Everywhere you are.</strong></div>
            </div>
          </div>

          <div className="hero-live-pulse">
            <div className="hero-live-head">
              <span className="pulse-dot" />
              <strong>Live &amp; upcoming today</strong>
            </div>
            {upcomingLive.map(session => (
              <div className="hero-live-item" key={session.id}>
                <div>
                  <b>{session.courseCode} · {session.title}</b>
                  <small><Clock3 size={11} /> {session.time} · {session.platform}</small>
                </div>
                <span className={`hero-live-tag ${session.status === "Live" ? "is-live" : ""}`}>
                  {session.status === "Live" ? <><Radio size={11} /> Live</> : `${session.day} ${session.month}`}
                </span>
              </div>
            ))}
          </div>

          <button type="button" className="hero-floating-card" onClick={() => enterPortal("Student")}>
            <span><CheckCircle2 size={17} /></span>
            <div><strong>Your next step starts here</strong><small>Launch the Student Learning Centre</small></div>
            <ArrowRight size={14} />
          </button>
          <div className="hero-thumb hero-thumb-a"><SafeImg src={IMG.library} alt="Students studying in the library" /></div>
          <div className="hero-sparkle sparkle-a">✳</div><div className="hero-sparkle sparkle-b">✳</div>
        </div>
        <div className="hero-scroll-cue"><span /> SCROLL TO EXPLORE</div>
      </section>

      <section className="landing-impact" aria-label="Platform highlights">
        <div><strong>One connected campus</strong><span>Everything you need to move forward</span></div>
        <div><b>Flexible</b><span>Learn on your schedule</span></div>
        <div><b>Connected</b><span>Live Jitsi &amp; peer discussions</span></div>
        <div><b>Empowering</b><span>Track results &amp; milestones</span></div>
      </section>

      <section className="landing-stats" aria-label="DU-DEMS by the numbers">
        <SafeImg className="landing-stats-bg" src={IMG.banner} alt="" aria-hidden="true" />
        <div className="landing-stats-overlay" />
        <div className="landing-stats-inner">
          <div className="landing-stats-copy">
            <span className="landing-kicker light"><span /> A CAMPUS THAT TRAVELS WITH YOU</span>
            <h2>Learning that reaches <em>every distance.</em></h2>
            <p>From the first enrolment to graduation day, DU-DEMS keeps thousands of learners connected to their university community.</p>
          </div>
          <div className="landing-stats-grid">
            <div><b>12k+</b><span>Active learners</span></div>
            <div><b>120+</b><span>Courses offered</span></div>
            <div><b>86</b><span>Expert instructors</span></div>
            <div><b>96%</b><span>Learner satisfaction</span></div>
          </div>
        </div>
      </section>

      <section className="landing-programs" id="programs">
        <div className="landing-section-heading">
          <div>
            <span className="landing-kicker"><span /> ACADEMIC CATALOGUE</span>
            <h2>Find the programme<br />built for <em>your future.</em></h2>
          </div>
          <p>Search accredited distance education programmes and explore active courses across Dilla University departments.</p>
        </div>

        <div className="catalog-smart-bar">
          <label className="catalog-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={programQuery}
              onChange={e => setProgramQuery(e.target.value)}
              placeholder="Search programmes by name, department, or level…"
              aria-label="Search programmes"
            />
          </label>
          <div className="catalog-pills" role="tablist" aria-label="Filter programmes">
            {filterOptions.map(option => (
              <button
                key={option}
                type="button"
                className={programFilter === option ? "is-active" : ""}
                onClick={() => setProgramFilter(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="catalog-program-grid">
          {filteredPrograms.map(prog => (
            <article className="catalog-program-card" key={prog.id}>
              <div className="catalog-card-top">
                <span className="catalog-level-badge">{prog.level}</span>
                <span className={`catalog-status-badge ${prog.status === "Active" ? "is-open" : ""}`}>{prog.status}</span>
              </div>
              <h3>{prog.name}</h3>
              <p className="catalog-dept"><Building2 size={14} /> {prog.department}</p>
              <div className="catalog-meta-row">
                <span><CalendarClock size={14} /> {prog.duration}</span>
                <span><Users size={14} /> {prog.students} learners</span>
              </div>
              <div className="catalog-card-actions">
                <Link to="/register" className="catalog-apply-link">Apply online <ArrowRight size={14} /></Link>
                <button type="button" onClick={() => enterPortal("Student")}>Preview courses</button>
              </div>
            </article>
          ))}
          {filteredPrograms.length === 0 && (
            <div className="catalog-empty">
              <p>No programmes match &ldquo;{programQuery}&rdquo;. Try clearing your filter.</p>
              <button type="button" className="landing-secondary" onClick={() => { setProgramFilter("All"); setProgramQuery(""); }}>Reset filters</button>
            </div>
          )}
        </div>

        <div className="featured-courses-strip">
          <div className="featured-courses-head">
            <span><Sparkles size={15} /> FEATURED DISTANCE COURSES</span>
            <button type="button" onClick={() => enterPortal("Student")}>View full catalogue <ArrowRight size={14} /></button>
          </div>
          <div className="featured-courses-grid">
            {featuredCourses.map(course => (
              <div className="featured-course-pill" key={course.code}>
                <span className="course-code-tag">{course.code}</span>
                <div>
                  <strong>{course.name}</strong>
                  <small>{course.dept} · {course.students} students</small>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="landing-program-grid">
          <article className="landing-program-card program-green">
            <div className="program-media"><SafeImg src={IMG.learn} alt="Student studying course materials with a laptop" /></div>
            <div className="program-copy"><span className="program-icon"><BookOpen size={20} /></span><small>01 / LEARN</small><h3>Courses that<br />move you forward.</h3><p>Structured learning units, lecture videos, assignments and resources, all in one place.</p><button onClick={() => enterPortal("Student")}>Explore learning <ArrowRight size={15} /></button></div>
            <div className="program-decoration">01</div>
          </article>
          <article className="landing-program-card program-blue">
            <div className="program-media"><SafeImg src={IMG.connect} alt="Student attending a live online class" /></div>
            <div className="program-copy"><span className="program-icon"><Video size={20} /></span><small>02 / CONNECT</small><h3>Real moments.<br />Real connection.</h3><p>Join Jitsi Meet live classes, collaborate in course discussions and stay close to instructors.</p><button onClick={() => enterPortal("Instructor")}>Discover live learning <ArrowRight size={15} /></button></div>
            <div className="program-decoration">02</div>
          </article>
          <article className="landing-program-card program-gold">
            <div className="program-media"><SafeImg src={IMG.grow} alt="Graduate celebrating achievement" /></div>
            <div className="program-copy"><span className="program-icon"><ChartNoAxesCombined size={20} /></span><small>03 / GROW</small><h3>Your progress,<br />made visible.</h3><p>Keep track of unit completion, approved results and the milestones that matter.</p><button onClick={goToPortal}>See the dashboard <ArrowRight size={15} /></button></div>
            <div className="program-decoration">03</div>
          </article>
        </div>
      </section>

      <section className="landing-portals" id="portals">
        <div className="portals-shell">
          <div className="landing-section-heading">
            <div>
              <span className="landing-kicker light"><span /> SMART UNIFIED ECOSYSTEM</span>
              <h2>One platform, tailored to <em>every role.</em></h2>
            </div>
            <p>Switch between role workspaces to preview how DU-DEMS serves students, faculty, registrars, finance officers and leadership.</p>
          </div>

          <div className="portal-tabs" role="tablist" aria-label="Role workspaces">
            {portalPreviews.map(item => (
              <button
                key={item.role}
                type="button"
                role="tab"
                aria-selected={activePortal.role === item.role}
                className={activePortal.role === item.role ? "is-active" : ""}
                onClick={() => setActivePortalRole(item.role)}
              >
                {item.role}
              </button>
            ))}
          </div>

          <div className="portal-preview-card" role="tabpanel">
            <div className="portal-preview-copy">
              <span className="portal-badge">{activePortal.badge}</span>
              <h3>{activePortal.headline}</h3>
              <p>{activePortal.summary}</p>
              <ul>
                {activePortal.highlights.map(point => (
                  <li key={point}><Check size={16} /> {point}</li>
                ))}
              </ul>
              <div className="portal-preview-actions">
                <button type="button" className="landing-primary" onClick={() => enterPortal(activePortal.role)}>
                  Open {activePortal.role} workspace <ArrowRight size={16} />
                </button>
                <button type="button" className="portal-signin-btn" onClick={() => setLoginOpen(true)}>
                  Sign in with credentials
                </button>
              </div>
            </div>
            <div className="portal-preview-metrics">
              <div className="portal-preview-header">
                <Award size={18} />
                <span>{activePortal.role} Snapshot</span>
              </div>
              <div className="portal-metric-grid">
                {activePortal.metrics.map(m => (
                  <div className="portal-metric-box" key={m.label}>
                    <strong>{m.value}</strong>
                    <span>{m.label}</span>
                  </div>
                ))}
              </div>
              <div className="portal-security-note">
                <ShieldCheck size={16} />
                <span>Protected by role-based access control &amp; institutional audit trails</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-gallery" id="campus">
        <div className="landing-section-heading"><div><span className="landing-kicker"><span /> LIFE AT DILLA UNIVERSITY</span><h2>Where learning<br />comes to <em>life.</em></h2></div><p>Real spaces, real people and a community that meets you wherever you are studying from.</p></div>
        <div className="gallery-grid">
          {gallery.map(item => <figure className={`gallery-item ${item.cls}`} key={item.tag}>
            <SafeImg src={item.src} alt={item.alt} loading="lazy" />
            <figcaption>{item.tag}</figcaption>
          </figure>)}
        </div>
      </section>

      <section className="landing-learning" id="learning">
        <div className="learning-copy"><span className="landing-kicker"><span /> DESIGNED AROUND YOU</span><h2>A better way to<br />show up for <em>learning.</em></h2><p>Whether you&apos;re studying, teaching or supporting the academic journey, DU-DEMS brings your learning community into one clear, welcoming space.</p><ul><li><Check size={16} /> Course units, videos and schedules in one place</li><li><Check size={16} /> Stay connected with Jitsi live classes &amp; discussions</li><li><Check size={16} /> Follow assignments, attendance and approved results</li></ul><button className="landing-primary" onClick={goToPortal}>Take a look inside <ArrowRight size={16} /></button></div>
        <div className="learning-visual"><SafeImg className="learning-image" src={IMG.learning} alt="Students learning together online" /><div className="learning-overlay" /><div className="learning-quote"><span>“</span><p>Education opens doors.<br />Distance shouldn&apos;t close them.</p><small>DILLA UNIVERSITY · DISTANCE EDUCATION</small></div><div className="learning-stamp"><GraduationCap size={22} /><span>LEARN<br />ANYWHERE</span></div></div>
      </section>

      <section className="landing-steps" aria-label="How it works">
        <div className="landing-section-heading centered"><div><span className="landing-kicker"><span /> A SIMPLE PATH FORWARD</span><h2>Three steps to<br />your <em>next chapter.</em></h2></div><p>Getting started is straightforward — from your first sign-in to graduation day.</p></div>
        <div className="steps-grid">
          {steps.map(step => <article className="step-card" key={step.num}>
            <div className="step-media"><SafeImg src={step.img} alt={step.title} loading="lazy" /><span className="step-num">{step.num}</span></div>
            <div className="step-body"><span className="step-icon"><step.icon size={18} /></span><h3>{step.title}</h3><p>{step.text}</p></div>
          </article>)}
        </div>
      </section>

      <section className="landing-testimonials" id="stories">
        <div className="landing-section-heading centered"><div><span className="landing-kicker"><span /> STORIES FROM OUR COMMUNITY</span><h2>Learners, educators,<br />and their <em>journeys.</em></h2></div><p>Hear from the people who study and teach through DU-DEMS every day.</p></div>
        <div className="testimonial-grid">
          {testimonials.map(item => <article className="testimonial-card" key={item.name}>
            <div className="testimonial-stars" aria-label="Rated 5 out of 5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={15} fill="currentColor" />)}</div>
            <Quote size={26} aria-hidden="true" />
            <p>{item.quote}</p>
            <div className="testimonial-person"><SafeImg src={item.img} alt={item.name} loading="lazy" /><div><strong>{item.name}</strong><span>{item.role}</span></div></div>
          </article>)}
        </div>
      </section>

      <section className="landing-faq" id="faq">
        <div className="landing-section-heading centered">
          <div>
            <span className="landing-kicker"><span /> QUESTIONS &amp; GUIDANCE</span>
            <h2>Everything you need<br />to get <em>started.</em></h2>
          </div>
          <p>Quick answers on admissions, live classrooms, progress tracking and academic verification.</p>
        </div>
        <div className="faq-list">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div className={`faq-item ${isOpen ? "is-open" : ""}`} key={item.q}>
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                >
                  <span><HelpCircle size={17} /> {item.q}</span>
                  <ChevronDown size={18} className="faq-chevron" />
                </button>
                {isOpen && <div className="faq-panel"><p>{item.a}</p></div>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="landing-cta" id="about">
        <div>
          <span className="landing-kicker"><span /> YOUR LEARNING COMMUNITY</span>
          <h2>Your next step starts <em>here.</em></h2>
          <p>Create an account or launch the interactive portal to see how learning, teaching and academic support come together.</p>
        </div>
        <div className="landing-cta-actions">
          <Link className="landing-secondary-btn" to="/register">Create account</Link>
          <button className="landing-primary" onClick={goToPortal}>Explore DU-DEMS <ArrowRight size={17} /></button>
        </div>
      </section>
    </main>

    <footer className="landing-footer-broad">
      <div className="footer-grid">
        <div className="footer-brand-col">
          <a href="#home" className="landing-brand">
            <span className="landing-brand-mark"><GraduationCap size={22} /></span>
            <span><strong>DU-DEMS</strong><small>DILLA UNIVERSITY</small></span>
          </a>
          <p>A connected distance education platform uniting course delivery, live classrooms, academic records and student support.</p>
        </div>
        <div className="footer-col">
          <strong>Explore</strong>
          <a href="#programs">Academic programmes</a>
          <a href="#portals">Role workspaces</a>
          <a href="#campus">Campus life</a>
          <a href="#faq">FAQ</a>
        </div>
        <div className="footer-col">
          <strong>Portals</strong>
          <button type="button" onClick={() => enterPortal("Student")}>Student portal</button>
          <button type="button" onClick={() => enterPortal("Instructor")}>Instructor portal</button>
          <button type="button" onClick={() => enterPortal("Registrar")}>Registrar office</button>
          <button type="button" onClick={() => enterPortal("Finance Officer")}>Finance office</button>
        </div>
        <div className="footer-col">
          <strong>Account</strong>
          <button type="button" onClick={() => setLoginOpen(true)}>Sign in</button>
          <Link to="/register">Create an account</Link>
          <Link to="/forgot-password">Reset password</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Dilla University · Distance Education Management System</span>
        <span>Built for connected, accessible higher education</span>
      </div>
    </footer>

    {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
  </div>;
}
