import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp, Clock3, ExternalLink,
  FileText, Film, FolderPlus, GraduationCap, Link2, ListChecks, LockKeyhole, Music,
  PlayCircle, Search, Sparkles, Trash2, Upload, Users
} from "lucide-react";
import type { LearningCourse, LearningMaterial, Lesson, MaterialType, Role } from "../types";
import { useAuth } from "../hooks/useAuth";
import { useLearningCourses } from "../hooks/useData";
import {
  ALLOWED_MATERIAL_EXTENSIONS, aiAskTutor, aiGenerateQuiz, aiSummarizeUnit,
  createCourseUnit, deleteLearningMaterial, formatFileSize, MAX_MATERIAL_MB,
  trackLessonProgress, uploadLearningMaterial, validateMaterialUpload,
  type AiQuizQuestion
} from "../services/learning";
import { USE_REMOTE_API } from "../services/resource";
import { DataError, DataLoading } from "./ui/DataState";
import Modal from "./ui/Modal";

const STAFF_ROLES: Role[] = [
  "Super Admin",
  "Instructor",
  "Distance Education Coordinator",
  "Department Head"
];

const statusIcon = {
  Completed: <CheckCircle2 size={17} />,
  "In progress": <PlayCircle size={17} />,
  Locked: <LockKeyhole size={17} />
};

const statusClass = {
  Completed: "lesson-done",
  "In progress": "lesson-current",
  Locked: "lesson-locked"
};

function materialIcon(type: MaterialType) {
  switch (type) {
    case "VIDEO": return <Film size={15} />;
    case "AUDIO": return <Music size={15} />;
    case "LINK": return <Link2 size={15} />;
    default: return <FileText size={15} />;
  }
}

function isPdfMaterial(material: LearningMaterial): boolean {
  const url = material.fileUrl ?? material.externalUrl ?? "";
  return material.contentType === "application/pdf" || /\.pdf($|\?)/i.test(url);
}

function isImageMaterial(material: LearningMaterial): boolean {
  const url = material.fileUrl ?? material.externalUrl ?? "";
  return material.contentType?.startsWith("image/") || /\.(png|jpe?g|webp|gif)($|\?)/i.test(url);
}

function recalcCourseProgress(lessons: Lesson[]): number {
  if (!lessons.length) return 0;
  const total = lessons.reduce((sum, item) => {
    const pct = item.completionPercent ?? (item.status === "Completed" ? 100 : item.status === "In progress" ? 40 : 0);
    return sum + pct;
  }, 0);
  return Math.round(total / lessons.length);
}

export default function LearningCenter({ onNotify }: { onNotify: (message: string) => void }) {
  const { role, user } = useAuth();
  const isStaff = role ? STAFF_ROLES.includes(role) : false;
  const queryClient = useQueryClient();
  const { items: learningCourses, isLoading, isFetching, isError, refetch } = useLearningCourses();
  const scopedCourses = !USE_REMOTE_API
    && user?.department
    && ["Student", "Instructor", "Department Head"].includes(role ?? "")
    ? learningCourses.filter(course => course.department?.toLowerCase() === user.department?.toLowerCase())
    : learningCourses;

  const [unitModalCourse, setUnitModalCourse] = useState<LearningCourse | null>(null);
  const [unitTitle, setUnitTitle] = useState("");
  const [unitDesc, setUnitDesc] = useState("");
  const [unitOrder, setUnitOrder] = useState(1);
  const [unitDuration, setUnitDuration] = useState(45);

  const [uploadTarget, setUploadTarget] = useState<{ courseId: string; lesson: Lesson } | null>(null);
  const [matTitle, setMatTitle] = useState("");
  const [matType, setMatType] = useState<MaterialType>("DOCUMENT");
  const [matFile, setMatFile] = useState<File | null>(null);
  const [matUrl, setMatUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [activeLesson, setActiveLesson] = useState<{ courseId: string; lesson: Lesson } | null>(null);
  const [activeMaterial, setActiveMaterial] = useState<LearningMaterial | null>(null);
  const lastSavedSecRef = useRef(0);

  const [aiQuestion, setAiQuestion] = useState("");
  const [aiBusy, setAiBusy] = useState<"" | "summary" | "ask" | "quiz">("");
  const [aiSummary, setAiSummary] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiQuestions, setAiQuestions] = useState<AiQuizQuestion[]>([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState<"All" | "In progress" | "Not started" | "Completed">("All");
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(() => new Set());

  const activeUnitId = activeLesson ? Number(activeLesson.lesson.unitId ?? activeLesson.lesson.id) : null;

  useEffect(() => {
    setAiQuestion("");
    setAiSummary("");
    setAiAnswer("");
    setAiQuestions([]);
  }, [activeLesson?.lesson.id]);

  const allLessons = scopedCourses.flatMap(c => c.lessons);
  const completed = allLessons.filter(l => l.status === "Completed").length;
  const inProgress = allLessons.filter(l => l.status === "In progress").length;
  const avgProgress = scopedCourses.length
    ? Math.round(scopedCourses.reduce((sum, c) => sum + c.progress, 0) / scopedCourses.length)
    : 0;

  const updateCoursesCache = (updater: (prev: LearningCourse[]) => LearningCourse[]) => {
    queryClient.setQueryData<LearningCourse[]>(["learning"], prev => updater(prev ?? learningCourses));
  };

  const openUnitModal = (course: LearningCourse) => {
    setUnitModalCourse(course);
    setUnitTitle("");
    setUnitDesc("");
    setUnitOrder(course.lessons.length + 1);
    setUnitDuration(45);
  };

  const submitUnit = async () => {
    if (!unitModalCourse) return;
    if (unitTitle.trim().length < 3) {
      onNotify("Enter a unit title (at least 3 characters).");
      return;
    }
    setIsSaving(true);
    try {
      const created = await createCourseUnit({
        courseId: unitModalCourse.courseId ?? unitModalCourse.id,
        title: unitTitle.trim(),
        description: unitDesc.trim(),
        order: Math.max(1, unitOrder),
        durationMinutes: Math.max(5, unitDuration)
      });
      if (USE_REMOTE_API) {
        await queryClient.invalidateQueries({ queryKey: ["learning"] });
      } else {
        updateCoursesCache(prev => prev.map(c => {
          if (c.id !== unitModalCourse.id) return c;
          const nextLessons = [...c.lessons, created].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          return { ...c, lessons: nextLessons, progress: recalcCourseProgress(nextLessons) };
        }));
      }
      setUnitModalCourse(null);
      onNotify(`Unit "${created.title}" added.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not create course unit.");
    } finally {
      setIsSaving(false);
    }
  };

  const openUploadModal = (courseId: string, lesson: Lesson) => {
    setUploadTarget({ courseId, lesson });
    setMatTitle("");
    setMatType("DOCUMENT");
    setMatFile(null);
    setMatUrl("");
  };

  const submitMaterial = async () => {
    if (!uploadTarget) return;
    if (matTitle.trim().length < 2) {
      onNotify("Enter a material title.");
      return;
    }
    const validationError = validateMaterialUpload(matType, matFile, matUrl);
    if (validationError) {
      onNotify(validationError);
      return;
    }

    setIsSaving(true);
    try {
      const created = await uploadLearningMaterial({
        unitId: uploadTarget.lesson.unitId ?? uploadTarget.lesson.id,
        title: matTitle.trim(),
        materialType: matType,
        file: matFile,
        externalUrl: matUrl,
        order: (uploadTarget.lesson.materials?.length ?? 0) + 1
      });
      if (USE_REMOTE_API) {
        await queryClient.invalidateQueries({ queryKey: ["learning"] });
      } else {
        updateCoursesCache(prev => prev.map(c => {
          if (c.id !== uploadTarget.courseId) return c;
          return {
            ...c,
            lessons: c.lessons.map(l =>
              l.id === uploadTarget.lesson.id
                ? { ...l, materials: [...(l.materials ?? []), created] }
                : l
            )
          };
        }));
      }
      setUploadTarget(null);
      onNotify(`Material "${created.title}" uploaded.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to upload material.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeMaterial = async (courseId: string, lessonId: string, materialId: string | number) => {
    try {
      await deleteLearningMaterial(materialId);
      if (USE_REMOTE_API) {
        await queryClient.invalidateQueries({ queryKey: ["learning"] });
      } else {
        updateCoursesCache(prev => prev.map(c => {
          if (c.id !== courseId) return c;
          return {
            ...c,
            lessons: c.lessons.map(l =>
              l.id === lessonId
                ? { ...l, materials: (l.materials ?? []).filter(m => m.id !== materialId) }
                : l
            )
          };
        }));
      }
      if (activeMaterial?.id === materialId) setActiveMaterial(null);
      onNotify("Material removed.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not delete material.");
    }
  };

  const saveProgress = async (
    courseId: string,
    lesson: Lesson,
    completionPercent: number,
    lastPositionSeconds = lesson.lastPositionSeconds ?? 0
  ) => {
    const pct = Math.min(100, Math.max(0, Math.round(completionPercent)));
    const nextStatus: Lesson["status"] = pct >= 100 ? "Completed" : "In progress";

    try {
      await trackLessonProgress({
        unitId: lesson.unitId ?? lesson.id,
        completionPercent: pct,
        lastPositionSeconds,
        status: pct >= 100 ? "COMPLETED" : "IN_PROGRESS"
      });
      if (USE_REMOTE_API) {
        await queryClient.invalidateQueries({ queryKey: ["learning"] });
      } else {
        updateCoursesCache(prev => prev.map(c => {
          if (c.id !== courseId) return c;
          const nextLessons = c.lessons.map((l, idx, arr) => {
            if (l.id === lesson.id) {
              return { ...l, status: nextStatus, completionPercent: pct, lastPositionSeconds };
            }
            if (pct >= 100 && idx > 0 && arr[idx - 1].id === lesson.id && l.status === "Locked") {
              return { ...l, status: "In progress" as const };
            }
            return l;
          });
          return { ...c, lessons: nextLessons, progress: recalcCourseProgress(nextLessons) };
        }));
      }
      setActiveLesson(prev =>
        prev && prev.lesson.id === lesson.id
          ? { ...prev, lesson: { ...prev.lesson, status: nextStatus, completionPercent: pct, lastPositionSeconds } }
          : prev
      );
      if (pct >= 100) onNotify(`Completed "${lesson.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not save learning progress.");
    }
  };

  const openLessonPlayer = (courseId: string, lesson: Lesson) => {
    const firstMedia = (lesson.materials ?? []).find(m => m.fileUrl || m.externalUrl) ?? lesson.materials?.[0] ?? null;
    lastSavedSecRef.current = lesson.lastPositionSeconds ?? 0;
    setActiveLesson({ courseId, lesson });
    setActiveMaterial(firstMedia);
  };

  const runAi = async (kind: "summary" | "ask" | "quiz") => {
    if (activeUnitId === null || Number.isNaN(activeUnitId)) {
      onNotify("This unit is not synced with the server yet.");
      return;
    }
    if (kind === "ask" && !aiQuestion.trim()) {
      onNotify("Type a question for the AI tutor first.");
      return;
    }
    setAiBusy(kind);
    try {
      if (kind === "summary") setAiSummary(await aiSummarizeUnit(activeUnitId));
      else if (kind === "ask") setAiAnswer(await aiAskTutor(activeUnitId, aiQuestion.trim()));
      else setAiQuestions(await aiGenerateQuiz(activeUnitId));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "The AI assistant is unavailable right now.");
    } finally {
      setAiBusy("");
    }
  };

  if (isError) return <DataError onRetry={refetch} />;
  if (isLoading || isFetching) return <DataLoading label="Loading your learning centre…" />;

  const acceptExt = ALLOWED_MATERIAL_EXTENSIONS[matType].join(",");
  const filters = ["All", "In progress", "Not started", "Completed"] as const;
  const filteredCourses = scopedCourses.filter(course => {
    const matchesSearch = `${course.code} ${course.name} ${course.instructor}`.toLowerCase().includes(courseSearch.toLowerCase());
    const matchesFilter = courseFilter === "All"
      || (courseFilter === "Completed" && course.progress >= 100)
      || (courseFilter === "In progress" && course.progress > 0 && course.progress < 100)
      || (courseFilter === "Not started" && course.progress <= 0);
    return matchesSearch && matchesFilter;
  });
  const focusCourse = scopedCourses.find(course => course.lessons.some(lesson => lesson.status === "In progress"))
    ?? scopedCourses.find(course => course.lessons.some(lesson => lesson.status !== "Locked"));
  const focusLesson = focusCourse?.lessons.find(lesson => lesson.status === "In progress")
    ?? focusCourse?.lessons.find(lesson => lesson.status !== "Locked");
  const toggleCourse = (courseId: string) => {
    setExpandedCourses(current => {
      const next = new Set(current);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      return next;
    });
  };

  return <>
    <section className="learning-welcome">
      <div className="learning-welcome-copy">
        <span className="learning-welcome-eyebrow"><Sparkles size={14} /> YOUR LEARNING SPACE</span>
        <h2>Keep your learning in motion.</h2>
        <p>Pick up where you left off, explore your course materials, and track your progress along the way.</p>
      </div>
      <div className="learning-welcome-action">
        <div className="learning-welcome-progress">
          <span className="learning-welcome-icon"><GraduationCap size={19} /></span>
          <div><strong>{avgProgress}%</strong><small>average progress</small></div>
        </div>
        <button
          className="learning-continue-btn"
          disabled={!focusCourse || !focusLesson}
          onClick={() => focusCourse && focusLesson && openLessonPlayer(focusCourse.id, focusLesson)}
        >
          Continue learning <ArrowRight size={16} />
        </button>
      </div>
      <div className="learning-welcome-art" aria-hidden="true"><BookOpen /></div>
    </section>

    <div className="learning-stats">
      <article className="learning-stat-card">
        <span className="learning-stat-icon stat-green"><BookOpen size={18} /></span>
        <div><strong>{scopedCourses.length}</strong><span>My courses</span></div>
      </article>
      <article className="learning-stat-card">
        <span className="learning-stat-icon stat-blue"><CheckCircle2 size={18} /></span>
        <div><strong>{completed}<small> / {allLessons.length}</small></strong><span>Units completed</span></div>
      </article>
      <article className="learning-stat-card">
        <span className="learning-stat-icon stat-amber"><PlayCircle size={18} /></span>
        <div><strong>{inProgress}</strong><span>In progress</span></div>
      </article>
      <article className="learning-stat-card">
        <span className="learning-stat-icon stat-purple"><ListChecks size={18} /></span>
        <div><strong>{allLessons.length}</strong><span>Total units</span></div>
      </article>
    </div>

    <section className="learning-courses-section">
      <div className="learning-section-heading">
        <div>
          <span className="learning-section-kicker">YOUR STUDY PLAN</span>
          <h2>Course library <span>{scopedCourses.length}</span></h2>
          <p>All your learning, organized in one place.</p>
        </div>
        <label className="learning-search">
          <Search size={17} />
          <input
            type="search"
            value={courseSearch}
            onChange={event => setCourseSearch(event.target.value)}
            placeholder="Search your courses"
            aria-label="Search your courses"
          />
        </label>
      </div>

      <div className="learning-filter-row" role="group" aria-label="Filter courses">
        {filters.map(filter => (
          <button
            key={filter}
            type="button"
            aria-pressed={courseFilter === filter}
            className={courseFilter === filter ? "active" : ""}
            onClick={() => setCourseFilter(filter)}
          >
            {filter}
            <span>{filter === "All" ? scopedCourses.length : scopedCourses.filter(course =>
              filter === "Completed"
                ? course.progress >= 100
                : filter === "In progress"
                  ? course.progress > 0 && course.progress < 100
                  : course.progress <= 0
            ).length}</span>
          </button>
        ))}
      </div>

      {scopedCourses.length === 0 ? (
        <div className="panel learning-empty">
          <span className="learning-empty-icon"><BookOpen size={25} /></span>
          <h3>No courses to learn yet</h3>
          <p>
            {isStaff
              ? "Courses will appear here once they are created. Use Courses to add one, then come back to add units and materials."
              : "Your courses will appear here once your enrollment is approved by the registrar. Contact your instructor or coordinator if you believe this is a mistake."}
          </p>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="learning-filter-empty">
          <Search size={20} />
          <span>No courses match this search or filter.</span>
          <button type="button" onClick={() => { setCourseSearch(""); setCourseFilter("All"); }}>Clear filters</button>
        </div>
      ) : (
        <div className="learning-course-grid">
          {filteredCourses.map((course, courseIdx) => {
            const isExpanded = expandedCourses.has(course.id);
            const materialCount = course.lessons.reduce((sum, lesson) => sum + (lesson.materials?.length ?? 0), 0);
            const nextLesson = course.lessons.find(lesson => lesson.status === "In progress")
              ?? course.lessons.find(lesson => lesson.status !== "Locked");
            const cardAction = course.progress >= 100 ? "Review course" : course.progress > 0 ? "Continue course" : "Start learning";
            return <article className="learning-card" key={course.id}>
              <div className={`learning-card-banner tone-${courseIdx % 4}`}>
                <div className="learning-card-banner-top">
                  <span className="learning-card-code">{course.code}</span>
                  <span className="learning-card-units"><ListChecks size={13} /> {course.lessons.length} units</span>
                </div>
                <div className="learning-card-art"><BookOpen size={31} strokeWidth={1.7} /></div>
                <span className="learning-card-watermark">{course.code.slice(0, 2).toUpperCase()}</span>
              </div>

              <div className="learning-card-content">
                <div className="learning-card-title">
                  <div>
                    <span className="learning-card-instructor"><Users size={13} /> {course.instructor || "Course instructor"}</span>
                    <h3>{course.name}</h3>
                  </div>
                  {isStaff && (
                    <button className="learning-add-unit" onClick={() => openUnitModal(course)}>
                      <FolderPlus size={15} /><span>Add unit</span>
                    </button>
                  )}
                </div>

                <div className="learning-card-progress">
                  <div><span>Course progress</span><strong>{course.progress}%</strong></div>
                  <div className="learning-progress-track" role="progressbar" aria-label={`${course.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={course.progress}>
                    <span style={{ width: `${Math.min(100, Math.max(0, course.progress))}%` }} />
                  </div>
                </div>

                <div className="learning-card-meta">
                  <span><ListChecks size={14} /> {course.lessons.length} units</span>
                  <span><FileText size={14} /> {materialCount} resources</span>
                </div>

                <div className="learning-next-lesson">
                  <span>{course.progress >= 100 ? "COURSE COMPLETE" : course.progress > 0 ? "PICK UP NEXT" : "READY TO BEGIN"}</span>
                  <strong>{nextLesson?.title ?? (course.lessons.length ? "No unlocked units yet" : "No units available yet")}</strong>
                  {nextLesson && <small><Clock3 size={12} /> {nextLesson.duration}</small>}
                </div>

                <div className="learning-card-actions">
                  <button
                    className="learning-card-primary"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && openLessonPlayer(course.id, nextLesson)}
                  >
                    {cardAction}<ArrowRight size={15} />
                  </button>
                  <button
                    className="learning-card-expand"
                    aria-expanded={isExpanded}
                    onClick={() => toggleCourse(course.id)}
                  >
                    {isExpanded ? "Hide units" : "View units"}
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>

                {isExpanded && <div className="learning-card-units">
                  {course.lessons.length === 0
                    ? <p className="empty-cell">No course units published yet.</p>
                    : course.lessons.map((lesson, lessonIdx) => {
                      const pct = lesson.completionPercent ?? (lesson.status === "Completed" ? 100 : 0);
                      const materials = lesson.materials ?? [];
                      return <div className={`lesson-unit-card lesson-${lesson.status.toLowerCase().replace(/\s+/g, "-")}`} key={lesson.id}>
                        <div className="lesson-row">
                          <span className={`lesson-icon ${statusClass[lesson.status]}`} aria-hidden="true">
                            <span className="lesson-num">{lesson.order ?? lessonIdx + 1}</span>
                            {statusIcon[lesson.status]}
                          </span>
                          <div className="lesson-body">
                            <strong>{lesson.title}</strong>
                            <span className="sub-text">
                              <Clock3 size={13} /> {lesson.duration} · {materials.length} material{materials.length === 1 ? "" : "s"}
                              {pct > 0 && pct < 100 ? ` · ${pct}% watched` : ""}
                            </span>
                          </div>
                          <span className={`lesson-status ${statusClass[lesson.status]}`}>{lesson.status}</span>
                          <div className="lesson-actions">
                            {isStaff && (
                              <button className="secondary-btn slim" onClick={() => openUploadModal(course.id, lesson)}>
                                <Upload size={14} /> Upload
                              </button>
                            )}
                            <button
                              className="secondary-btn slim"
                              disabled={lesson.status === "Locked" && !isStaff}
                              onClick={() => openLessonPlayer(course.id, lesson)}
                            >
                              {lesson.status === "Completed" ? "Review" : lesson.status === "In progress" ? "Continue" : isStaff ? "Preview" : "Locked"}
                            </button>
                          </div>
                        </div>
                        {materials.length > 0 && (
                          <div className="material-chips">
                            {materials.map(material => (
                              <span className="material-chip" key={material.id}>
                                {materialIcon(material.materialType)}
                                <button
                                  type="button"
                                  className="material-chip-btn"
                                  disabled={lesson.status === "Locked" && !isStaff}
                                  onClick={() => {
                                    setActiveLesson({ courseId: course.id, lesson });
                                    setActiveMaterial(material);
                                  }}
                                >
                                  {material.title}
                                  {material.fileSize ? <small> ({formatFileSize(material.fileSize)})</small> : null}
                                </button>
                                {isStaff && (
                                  <button
                                    type="button"
                                    className="material-chip-del"
                                    aria-label={`Remove ${material.title}`}
                                    onClick={() => void removeMaterial(course.id, lesson.id, material.id)}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>;
                    })}
                </div>}
              </div>
            </article>;
          })}
        </div>
      )}
    </section>

    {unitModalCourse && (
      <Modal
        eyebrow={unitModalCourse.code}
        title="Add course unit"
        description={`Create a new learning unit for ${unitModalCourse.name}.`}
        onClose={() => setUnitModalCourse(null)}
        footer={<>
          <button className="secondary-btn" onClick={() => setUnitModalCourse(null)}>Cancel</button>
          <button className="primary-btn" disabled={isSaving} onClick={() => void submitUnit()}>
            <FolderPlus size={15} /> {isSaving ? "Saving…" : "Create unit"}
          </button>
        </>}
      >
        <label className="field-label">Unit title
          <input value={unitTitle} onChange={e => setUnitTitle(e.target.value)} placeholder="e.g. Query optimization & indexing" />
        </label>
        <label className="field-label">Description (optional)
          <input value={unitDesc} onChange={e => setUnitDesc(e.target.value)} placeholder="Short summary of learning objectives" />
        </label>
        <div className="form-row-2">
          <label className="field-label">Unit order
            <input type="number" min={1} value={unitOrder} onChange={e => setUnitOrder(Number(e.target.value) || 1)} />
          </label>
          <label className="field-label">Estimated minutes
            <input type="number" min={5} max={600} value={unitDuration} onChange={e => setUnitDuration(Number(e.target.value) || 45)} />
          </label>
        </div>
      </Modal>
    )}

    {uploadTarget && (
      <Modal
        eyebrow="LEARNING MATERIAL"
        title="Upload material or video"
        description={`Attach a validated file or link to "${uploadTarget.lesson.title}".`}
        onClose={() => setUploadTarget(null)}
        footer={<>
          <button className="secondary-btn" onClick={() => setUploadTarget(null)}>Cancel</button>
          <button className="primary-btn" disabled={isSaving} onClick={() => void submitMaterial()}>
            <Upload size={15} /> {isSaving ? "Uploading…" : "Upload material"}
          </button>
        </>}
      >
        <label className="field-label">Material title
          <input value={matTitle} onChange={e => setMatTitle(e.target.value)} placeholder="e.g. Week 3 lecture recording" />
        </label>
        <label className="field-label">Material type
          <select value={matType} onChange={e => { setMatType(e.target.value as MaterialType); setMatFile(null); }}>
            <option value="DOCUMENT">Document (PDF, DOCX, TXT, ZIP — max 25 MB)</option>
            <option value="SLIDES">Slides (PPT, PPTX, PDF — max 25 MB)</option>
            <option value="VIDEO">Video (MP4, WebM, MOV — max 250 MB)</option>
            <option value="AUDIO">Audio (MP3, WAV, M4A — max 250 MB)</option>
            <option value="LINK">External Link</option>
          </select>
        </label>
        {matType !== "LINK" && (
          <label className="field-label">
            Select file (max {MAX_MATERIAL_MB[matType]} MB)
            <input
              type="file"
              accept={acceptExt}
              onChange={e => setMatFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
        <label className="field-label">
          {matType === "LINK" ? "External URL" : "Or external URL (optional)"}
          <input
            type="url"
            value={matUrl}
            onChange={e => setMatUrl(e.target.value)}
            placeholder="https://..."
          />
        </label>
      </Modal>
    )}

    {activeLesson && (
      <Modal
        className="modal-study"
        eyebrow="COURSE UNIT"
        title={activeLesson.lesson.title}
        description={activeLesson.lesson.description || `Duration: ${activeLesson.lesson.duration} · Progress: ${activeLesson.lesson.completionPercent ?? 0}%`}
        onClose={() => setActiveLesson(null)}
        footer={<>
          <button
            className="secondary-btn"
            onClick={() => void saveProgress(activeLesson.courseId, activeLesson.lesson, activeLesson.lesson.completionPercent ?? 0)}
          >
            Save progress
          </button>
          <button
            className="primary-btn"
            onClick={() => void saveProgress(activeLesson.courseId, activeLesson.lesson, 100)}
          >
            <CheckCircle2 size={15} /> Mark completed
          </button>
        </>}
      >
        {(activeLesson.lesson.materials ?? []).length > 0 && (
          <div className="material-switcher">
            {(activeLesson.lesson.materials ?? []).map(m => (
              <button
                key={m.id}
                type="button"
                className={activeMaterial?.id === m.id ? "tab-active" : ""}
                onClick={() => setActiveMaterial(m)}
              >
                {materialIcon(m.materialType)} {m.title}
              </button>
            ))}
          </div>
        )}

        {activeMaterial ? (
          <div className="media-stage">
            {activeMaterial.materialType === "VIDEO" && (activeMaterial.fileUrl || activeMaterial.externalUrl) ? (
              <video
                key={String(activeMaterial.id)}
                controls
                className="media-player"
                src={activeMaterial.fileUrl || activeMaterial.externalUrl}
                onLoadedMetadata={e => {
                  const pos = activeLesson.lesson.lastPositionSeconds ?? 0;
                  if (pos > 0 && e.currentTarget.duration > pos) e.currentTarget.currentTime = pos;
                }}
                onPause={e => {
                  const dur = e.currentTarget.duration || 0;
                  const cur = Math.floor(e.currentTarget.currentTime);
                  const pct = dur > 0 ? Math.min(99, Math.round((cur / dur) * 100)) : 50;
                  if (Math.abs(cur - lastSavedSecRef.current) >= 5) {
                    lastSavedSecRef.current = cur;
                    void saveProgress(activeLesson.courseId, activeLesson.lesson, pct, cur);
                  }
                }}
                onEnded={e => {
                  const cur = Math.floor(e.currentTarget.duration || 0);
                  void saveProgress(activeLesson.courseId, activeLesson.lesson, 100, cur);
                }}
              />
            ) : activeMaterial.materialType === "AUDIO" && (activeMaterial.fileUrl || activeMaterial.externalUrl) ? (
              <audio
                key={String(activeMaterial.id)}
                controls
                className="audio-player"
                src={activeMaterial.fileUrl || activeMaterial.externalUrl}
                onEnded={() => void saveProgress(activeLesson.courseId, activeLesson.lesson, 100)}
              />
            ) : isPdfMaterial(activeMaterial) && (activeMaterial.fileUrl || activeMaterial.externalUrl) ? (
              <iframe
                key={String(activeMaterial.id)}
                title={activeMaterial.title}
                className="media-player media-frame"
                src={activeMaterial.fileUrl || activeMaterial.externalUrl}
              />
            ) : isImageMaterial(activeMaterial) && (activeMaterial.fileUrl || activeMaterial.externalUrl) ? (
              <img
                key={String(activeMaterial.id)}
                className="media-player media-image"
                src={activeMaterial.fileUrl || activeMaterial.externalUrl}
                alt={activeMaterial.title}
              />
            ) : (
              <div className="material-preview-card">
                <div>
                  <strong>{activeMaterial.title}</strong>
                  <p className="sub-text">
                    {activeMaterial.originalFilename || activeMaterial.externalUrl || activeMaterial.materialType}
                    {activeMaterial.fileSize ? ` · ${formatFileSize(activeMaterial.fileSize)}` : ""}
                  </p>
                </div>
                {(activeMaterial.fileUrl || activeMaterial.externalUrl) ? (
                  <a
                    className="primary-btn slim"
                    href={activeMaterial.fileUrl || activeMaterial.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={14} /> Open material
                  </a>
                ) : (
                  <span className="sub-text">No file or link attached — edit this material to add a resource.</span>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="sub-text">No materials attached to this unit yet. Click "Mark completed" once you finish studying this unit.</p>
        )}

        <div className="ai-tutor-panel">
          <div className="ai-tutor-head">
            <span className="ai-tutor-badge"><Sparkles size={14} /> AI study assistant</span>
            <div className="ai-tutor-actions">
              <button className="secondary-btn slim" disabled={!!aiBusy} onClick={() => void runAi("summary")}>
                {aiBusy === "summary" ? "Summarizing…" : "Summarize"}
              </button>
              <button className="secondary-btn slim" disabled={!!aiBusy} onClick={() => void runAi("quiz")}>
                {aiBusy === "quiz" ? "Generating…" : "Quiz me"}
              </button>
            </div>
          </div>

          {aiSummary && (
            <div className="ai-tutor-output">
              <strong>Summary</strong>
              <p className="sub-text">{aiSummary}</p>
            </div>
          )}

          <div className="ai-tutor-ask">
            <input
              value={aiQuestion}
              onChange={e => setAiQuestion(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") void runAi("ask"); }}
              placeholder="Ask the AI tutor about this unit…"
            />
            <button className="primary-btn slim" disabled={!!aiBusy} onClick={() => void runAi("ask")}>
              {aiBusy === "ask" ? "Thinking…" : "Ask"}
            </button>
          </div>
          {aiAnswer && (
            <div className="ai-tutor-output">
              <strong>AI answer</strong>
              <p className="sub-text">{aiAnswer}</p>
            </div>
          )}

          {aiQuestions.length > 0 && (
            <div className="ai-tutor-output">
              <strong>Self-test questions</strong>
              <ol className="ai-quiz-list">
                {aiQuestions.map((q, i) => (
                  <li key={i}>
                    <span>{q.question}</span>
                    <details><summary>Show answer</summary><p className="sub-text">{q.answer}</p></details>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </Modal>
    )}
  </>;
}
