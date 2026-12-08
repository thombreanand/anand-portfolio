"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  certifications,
  experience,
  profile,
  projects,
  skills,
  socials,
} from "./portfolio-data";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const navigation = [
  { label: "Overview", href: "#overview" },
  { label: "AI Assistant", href: "#assistant" },
  { label: "Help", href: "#help" },
  { label: "Portfolio", href: "#portfolio" },
  { label: "Reviews", href: "#reviews" },
];

type Notice = { kind: "success" | "error"; text: string };
type PublicReview = {
  id: number;
  name: string;
  message: string;
  rating: number;
  created_at: string;
};
type CoachFeedback = {
  overall_feedback: string;
  scores: Record<string, number | null>;
  strengths: string[];
  improvements: string[];
  corrections: { original: string; improved: string; explanation: string }[];
  suggested_exercises: string[];
  next_practice: string;
};
type CoachAnalysis = {
  practice_mode: string;
  transcript: string;
  duration_seconds: number;
  word_count: number;
  words_per_minute: number;
  filler_word_count: number;
  feedback: CoachFeedback;
};
type CoachSession = CoachAnalysis & { id: string; created_at: string };
type ChatMessage = { role: "user" | "assistant"; text: string };

const practiceModes = [
  { value: "hr", label: "HR interview" },
  { value: "technical", label: "Technical interview" },
  { value: "java", label: "Java interview" },
  { value: "full_stack", label: "Full-stack developer interview" },
  { value: "self_introduction", label: "Self introduction" },
  { value: "project_explanation", label: "Project explanation" },
  { value: "general", label: "General communication" },
  { value: "presentation", label: "Presentation practice" },
  { value: "random_topic", label: "Random topic" },
  { value: "workplace", label: "Workplace communication" },
];

const coachPrompts: Record<string, string[]> = {
  hr: ["Tell me about yourself and what you are looking for in your next opportunity."],
  technical: ["Explain how you would approach solving a technical problem you have not seen before."],
  java: ["Explain the difference between an interface and an abstract class in Java."],
  full_stack: ["Walk me through how a web request travels from a browser to a backend and back."],
  self_introduction: ["Introduce yourself and share one area of development you are currently learning."],
  project_explanation: ["Choose one project and explain its purpose, your contribution, and one challenge you faced."],
  general: ["Describe something you learned recently and how you applied it."],
  presentation: ["Give a short presentation on a technology or idea you find interesting."],
  random_topic: ["What is one small change that could make your community better?"],
  workplace: ["How would you explain a project delay and your next steps to a teammate?"],
};

const dailyChallenges = [
  { topic: "A skill you are building", word: "articulate", meaning: "to express an idea clearly" },
  { topic: "A project you are proud of", word: "practical", meaning: "useful and suited to a real situation" },
  { topic: "A challenge you learned from", word: "approach", meaning: "a way of dealing with something" },
  { topic: "An idea that inspires you", word: "perspective", meaning: "a way of thinking about something" },
  { topic: "How technology helps people", word: "reliable", meaning: "able to be trusted to work well" },
  { topic: "A goal for this month", word: "progress", meaning: "forward movement toward a goal" },
  { topic: "A person who taught you something", word: "collaborate", meaning: "to work together with others" },
];

const chatRouteUnavailableMessage =
  "This backend is outdated and does not include AI chat. Stop it, then restart this project's backend from the backend folder.";

async function postForm(path: string, values: Record<string, string>) {
  const response = await fetch(`${apiUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const result = (await response.json()) as { detail?: string };
  if (!response.ok) {
    throw new Error(result.detail ?? "The request could not be completed.");
  }
  return result;
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {description && <p className="section-description">{description}</p>}
    </div>
  );
}

function FormNotice({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  return (
    <p className={`form-notice form-notice--${notice.kind}`} role="status">
      {notice.text}
    </p>
  );
}

function SocialIcon({ name }: { name: string }) {
  const iconProps = {
    "aria-hidden": true as const,
    fill: "none",
    height: 16,
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
    width: 16,
  };

  if (name === "GitHub") {
    return (
      <svg {...iconProps}>
        <path d="M8.2 19.5c-4.1 1.2-4.1-2-5.8-2.6m11.6 4v-3.1a2.7 2.7 0 0 0-.8-2.1c2.8-.3 5.7-1.3 5.7-6a4.7 4.7 0 0 0-1.2-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.3 1.2a11.2 11.2 0 0 0-6 0C6 3 5 3.3 5 3.3a4.3 4.3 0 0 0-.1 3.2 4.7 4.7 0 0 0-1.2 3.3c0 4.6 2.9 5.6 5.7 5.9a2.7 2.7 0 0 0-.8 2.1v3.1" />
      </svg>
    );
  }

  if (name === "LinkedIn") {
    return (
      <svg {...iconProps}>
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M8 10v7m0-10v.01M12 17v-7m0 3a3 3 0 0 1 6 0v4" />
      </svg>
    );
  }

  if (name === "Instagram") {
    return (
      <svg {...iconProps}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M17.5 6.5h.01" />
      </svg>
    );
  }

  return (
    <svg {...iconProps}>
      <path d="m8 6-5 6 5 6m8-12 5 6-5 6m-2-14-4 18" />
    </svg>
  );
}

function SkillIcon({ category }: { category: string }) {
  const iconProps = {
    "aria-hidden": true as const,
    fill: "none",
    height: 20,
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
    width: 20,
  };

  if (category === "Java & backend") {
    return (
      <svg {...iconProps}>
        <rect x="4" y="4" width="16" height="6" rx="2" />
        <rect x="4" y="14" width="16" height="6" rx="2" />
        <path d="M8 7h.01M8 17h.01m4-10h4m-4 10h4" />
      </svg>
    );
  }

  if (category === "Frontend development") {
    return (
      <svg {...iconProps}>
        <rect x="3" y="4" width="18" height="14" rx="2" />
        <path d="M3 8h18M10 18v2m4-2v2m-7 0h12M8 12l-2 2 2 2m4 0 2-2-2-2" />
      </svg>
    );
  }

  if (category === "Databases") {
    return (
      <svg {...iconProps}>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5m-16 7c0 1.7 3.6 3 8 3s8-1.3 8-3m-16 7c0 1.7 3.6 3 8 3s8-1.3 8-3" />
      </svg>
    );
  }

  if (category === "Computer science") {
    return (
      <svg {...iconProps}>
        <circle cx="12" cy="5" r="2" />
        <circle cx="5" cy="18" r="2" />
        <circle cx="19" cy="18" r="2" />
        <path d="m11 7-5 9m7-9 5 9m-11 2h10" />
      </svg>
    );
  }

  if (category === "Tools & technologies") {
    return (
      <svg {...iconProps}>
        <path d="M14 6a5 5 0 0 0-6.5 6.5L3 17l4 4 4.5-4.5A5 5 0 0 0 18 10l-3 3-4-4 3-3Z" />
      </svg>
    );
  }

  return (
    <svg {...iconProps}>
      <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-13-4 18" />
    </svg>
  );
}

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [glassMode, setGlassMode] = useState(false);
  const [portraitMissing, setPortraitMissing] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [apiOnline, setApiOnline] = useState(false);
  const [publicReviews, setPublicReviews] = useState<PublicReview[]>([]);
  const [reviewNotice, setReviewNotice] = useState<Notice | null>(null);
  const [contactNotice, setContactNotice] = useState<Notice | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [assistantChatAvailable, setAssistantChatAvailable] = useState<boolean | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState("");
  const [recordingError, setRecordingError] = useState("");
  const [recording, setRecording] = useState<Blob | null>(null);
  const [practiceMinutes, setPracticeMinutes] = useState(1);
  const [practiceMode, setPracticeMode] = useState("general");
  const [consentToSendAudio, setConsentToSendAudio] = useState(false);
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachNotice, setCoachNotice] = useState<Notice | null>(null);
  const [coachResult, setCoachResult] = useState<CoachAnalysis | null>(null);
  const [coachHistory, setCoachHistory] = useState<CoachSession[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatQuestion, setChatQuestion] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatNotice, setChatNotice] = useState<Notice | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const mediaStream = useRef<MediaStream | null>(null);
  const audioChunks = useRef<Blob[]>([]);

  useEffect(() => {
    setGlassMode(window.localStorage.getItem("portfolio-glass-mode") === "on");
    setChallengeIndex(new Date().getDate() % dailyChallenges.length);
    try {
      const savedHistory = window.localStorage.getItem("anand-coach-history");
      if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory) as CoachSession[];
        if (Array.isArray(parsedHistory)) setCoachHistory(parsedHistory.slice(0, 10));
      }
    } catch {
      setCoachNotice({
        kind: "error",
        text: "Saved practice history could not be read in this browser.",
      });
    }
    const controller = new AbortController();
    fetch(`${apiUrl}/api/health`, { signal: controller.signal })
      .then(async (response) => {
        setApiOnline(response.ok);
        if (response.ok) {
          const health = (await response.json()) as {
            ai_configured?: boolean;
            assistant_chat_available?: boolean;
          };
          setAiConfigured(health.ai_configured === true);
          setAssistantChatAvailable(health.assistant_chat_available === true);
        }
      })
      .catch(() => {
        setApiOnline(false);
        setAssistantChatAvailable(null);
      });
    fetch(`${apiUrl}/api/reviews?limit=6`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then((reviews: PublicReview[]) => setPublicReviews(reviews))
      .catch(() => setPublicReviews([]));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(
      () => setRecordingSeconds((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (isRecording && recordingSeconds >= practiceMinutes * 60) {
      setRecordedSeconds(recordingSeconds);
      if (mediaRecorder.current?.state === "recording") mediaRecorder.current.stop();
      mediaStream.current?.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
    }
  }, [isRecording, practiceMinutes, recordingSeconds]);

  useEffect(
    () => () => {
      mediaStream.current?.getTracks().forEach((track) => track.stop());
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    },
    [recordingUrl],
  );

  function toggleGlassMode() {
    setGlassMode((enabled) => {
      const next = !enabled;
      window.localStorage.setItem("portfolio-glass-mode", next ? "on" : "off");
      return next;
    });
  }

  async function handleForm(
    event: FormEvent<HTMLFormElement>,
    endpoint: string,
    setNotice: (notice: Notice) => void,
    successText: string,
    failureText?: string,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values: Record<string, string> = {};
    formData.forEach((value, key) => {
      if (typeof value === "string") values[key] = value;
    });

    try {
      await postForm(endpoint, values);
      setNotice({ kind: "success", text: successText });
      form.reset();
    } catch (error) {
      setNotice({
        kind: "error",
        text:
          failureText ??
          (error instanceof Error
            ? error.message
            : "Could not connect to the backend. Please try again."),
      });
    }
  }

  function formatTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  async function startRecording() {
    setRecordingError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setRecordingError("Audio recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStream.current = stream;
      audioChunks.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorder.current = recorder;
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) audioChunks.current.push(event.data);
      });
      recorder.addEventListener("stop", () => {
        const audio = new Blob(audioChunks.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setRecording(audio);
        setRecordingUrl((previousUrl) => {
          if (previousUrl) URL.revokeObjectURL(previousUrl);
          return URL.createObjectURL(audio);
        });
        stream.getTracks().forEach((track) => track.stop());
      });
      recorder.start();
      setRecordingSeconds(0);
      setRecordedSeconds(0);
      setRecording(null);
      setConsentToSendAudio(false);
      setCoachResult(null);
      setCoachNotice(null);
      setRecordingUrl("");
      setIsRecording(true);
    } catch {
      setRecordingError(
        "Microphone access was not available. Check browser permissions and try again.",
      );
    }
  }

  function stopRecording() {
    setRecordedSeconds(recordingSeconds);
    if (mediaRecorder.current?.state === "recording") mediaRecorder.current.stop();
    mediaStream.current?.getTracks().forEach((track) => track.stop());
    setIsRecording(false);
  }

  async function analyzePractice() {
    if (!recording) {
      setCoachNotice({ kind: "error", text: "Record a response before requesting analysis." });
      return;
    }
    if (!consentToSendAudio) {
      setCoachNotice({
        kind: "error",
        text: "Confirm the audio-sharing consent checkbox before submitting this recording.",
      });
      return;
    }

    setCoachBusy(true);
    setCoachNotice(null);
    try {
      const response = await fetch(`${apiUrl}/api/coach/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": recording.type.split(";")[0] || "audio/webm",
          "X-Audio-Consent": "true",
          "X-Audio-Duration": String(Math.max(recordedSeconds, 1)),
          "X-Practice-Mode": practiceMode,
        },
        body: recording,
      });
      const payload = (await response.json()) as CoachAnalysis & { detail?: string };
      if (!response.ok) throw new Error(payload.detail ?? "Could not analyze the recording.");

      setCoachResult(payload);
      const session: CoachSession = {
        ...payload,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      const nextHistory = [session, ...coachHistory].slice(0, 10);
      setCoachHistory(nextHistory);
      try {
        window.localStorage.setItem("anand-coach-history", JSON.stringify(nextHistory));
        setCoachNotice({ kind: "success", text: "Your coaching report is ready and saved in this browser." });
      } catch {
        setCoachNotice({
          kind: "error",
          text: "The report is ready, but this browser could not save it to practice history.",
        });
      }
    } catch (error) {
      setCoachNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not connect to the coaching service.",
      });
    } finally {
      setCoachBusy(false);
    }
  }

  async function sendChatMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = chatQuestion.trim();
    if (question.length < 2) {
      if (!chatNotice) setChatNotice({ kind: "error", text: "Enter a question to start the conversation." });
      return;
    }
    if (assistantChatAvailable === false) {
      setChatNotice({ kind: "error", text: chatRouteUnavailableMessage });
      return;
    }
    setChatMessages((messages) => [...messages, { role: "user", text: question }]);
    setChatBusy(true);
    setChatNotice(null);
    try {
      const response = await fetch(`${apiUrl}/api/assistant/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const payload = (await response.json()) as { answer?: string; detail?: string };
      if (!response.ok) {
        if (response.status === 404) throw new Error(chatRouteUnavailableMessage);
        throw new Error(payload.detail ?? "Could not get an assistant response.");
      }
      setChatMessages((messages) => [
        ...messages,
        { role: "assistant", text: payload.answer ?? "The assistant returned no answer." },
      ]);
      setChatQuestion("");
    } catch (error) {
      setChatNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not connect to the portfolio assistant.",
      });
    } finally {
      setChatBusy(false);
    }
  }

  return (
    <div className={`site-shell${glassMode ? " glass-mode" : ""}`}>
      <div className={`sidebar-backdrop${sidebarOpen ? " is-visible" : ""}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`sidebar${sidebarOpen ? " sidebar--open" : ""}`}>
        <a className="brand" href="#overview" onClick={() => setSidebarOpen(false)}>
          <span className="brand-mark">AT</span>
          <span className="brand-name">Anand Thombre</span>
        </a>
        <p className="sidebar-label">NAVIGATION</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const target = item.href.slice(1);
            return (
              <a
                className={`side-nav__link${activeSection === target ? " is-active" : ""}`}
                href={item.href}
                key={item.href}
                onClick={() => {
                  setActiveSection(target);
                  setSidebarOpen(false);
                }}
              >
                <span className="nav-indicator" />
                {item.label}
              </a>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-socials">
            {socials.map((social) => (
              <a href={social.href} key={social.name} target="_blank" rel="noreferrer" aria-label={social.name}>
                <SocialIcon name={social.name} />
              </a>
            ))}
          </div>
          <p className="sidebar-email">{profile.email}</p>
          <label className="glass-control">
            <span>Glass mode</span>
            <input
              type="checkbox"
              checked={glassMode}
              onChange={toggleGlassMode}
              aria-label="Toggle glass mode"
            />
            <span className="switch" aria-hidden="true" />
          </label>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="menu-toggle"
            type="button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className="topbar-note">
            <span className={`api-indicator${apiOnline ? " is-online" : ""}`} />
            {apiOnline ? "Services connected" : "Portfolio"}
          </div>
          <a className="topbar-contact" href={`mailto:${profile.email}`}>
            Let&apos;s talk <span aria-hidden="true">↗</span>
          </a>
        </header>

        <div className="content-wrap">
          <section className="hero section-card" id="overview">
            <div className="hero-copy">
              <p className="eyebrow"><span className="eyebrow-line" /> DEVELOPER PORTFOLIO</p>
              <h1>{profile.tagline}</h1>
              <p className="hero-intro">
                I&apos;m <strong>{profile.name}</strong>, an Information Technology
                graduate interested in building thoughtful digital experiences.
              </p>
              <div className="availability">
                <span className="availability-dot" />
                Open to Freelancing
              </div>
              <div className="hero-actions">
                <a className="button button--primary" href="#contact">
                  Hire me <span aria-hidden="true">↗</span>
                </a>
                <a className="button button--secondary" href="#portfolio">
                  View my work <span aria-hidden="true">↓</span>
                </a>
              </div>
              <div className="hero-socials">
                {socials.map((social) => (
                  <a href={social.href} key={social.name} target="_blank" rel="noreferrer">
                    <SocialIcon name={social.name} />
                    {social.name}
                  </a>
                ))}
              </div>
            </div>
            <div className="hero-visual" aria-label="Profile photo">
              <div className="hero-orbit hero-orbit--one" />
              <div className="hero-orbit hero-orbit--two" />
              {portraitMissing ? (
                <div className="portrait-placeholder">
                  <span>AT</span>
                  <small>PROFILE PHOTO</small>
                </div>
              ) : (
                <Image
                  className="portrait-image"
                  src="/profile-photo.jpg"
                  alt="Anand Thombre"
                  width={204}
                  height={250}
                  sizes="204px"
                  onError={() => setPortraitMissing(true)}
                />
              )}
              <div className="floating-note">
                <span className="floating-note__icon">✦</span>
                <span><strong>Passionate about code</strong><small>Always building &amp; learning</small></span>
              </div>
              <span className="hero-spark hero-spark--one">✳</span>
              <span className="hero-spark hero-spark--two">✦</span>
            </div>
            <a className="scroll-cue" href="#about"><span /> SCROLL TO EXPLORE</a>
          </section>

          <section className="section-block" id="about">
            <SectionHeading eyebrow="A LITTLE ABOUT ME" title="Building skills, one idea at a time." />
            <div className="about-grid">
              <article className="section-card about-copy">
                <p>
                  I&apos;m a Bachelor of Engineering graduate in Information
                  Technology from Nashik. My learning spans programming,
                  backend and frontend technologies, and computer science
                  fundamentals.
                </p>
                <p>
                  I enjoy turning ideas into practical projects and am open to
                  suitable freelance development opportunities.
                </p>
                <a className="text-link" href={`mailto:${profile.email}`}>Get in touch <span>↗</span></a>
              </article>
              <article className="section-card education-card">
                <span className="card-kicker">EDUCATION</span>
                <div className="education-year">2022 – 2025</div>
                <h3>Bachelor of Engineering</h3>
                <p>Information Technology</p>
                <p className="muted">
                  Pune Vidyarthi Griha&apos;s College of Engineering &amp; S. S.
                  Dhamankar Institute of Management, Nashik
                </p>
                <div className="cgpa"><strong>8.62</strong><span>CGPA</span></div>
              </article>
            </div>
          </section>

          <section className="section-block" id="skills">
            <SectionHeading eyebrow="WHAT I WORK WITH" title="Skills & technologies" description="A snapshot of the tools and concepts I have studied and worked with." />
            <div className="skill-grid">
              {Object.entries(skills).map(([category, items], index) => (
                <article className="section-card skill-card" key={category}>
                  <span className="skill-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="skill-card__heading">
                    <span className="skill-card__icon"><SkillIcon category={category} /></span>
                    <h3>{category}</h3>
                  </div>
                  <div className="tag-list">
                    {items.map((item) => <span className="tag" key={item}>{item}</span>)}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section-block" id="portfolio">
            <SectionHeading eyebrow="SELECTED WORK" title="Projects" description="Explore the project repositories for their source code and implementation details." />
            <div className="project-grid">
              {projects.map((project, index) => (
                <article className="section-card project-card" key={project.name}>
                  <div className={`project-art project-art--${index + 1}`}>
                    <Image
                      className="project-art__image"
                      src={project.image}
                      alt={project.imageAlt}
                      fill
                      sizes="(max-width: 580px) 100vw, (max-width: 820px) 50vw, 33vw"
                    />
                    <span className="project-index">0{index + 1}</span>
                    <span className="project-art-caption">SAMPLE PREVIEW</span>
                  </div>
                  <div className="project-info">
                    <p className="card-kicker">PROJECT 0{index + 1}</p>
                    <h3>{project.name}</h3>
                    <a className="text-link" href={project.href} target="_blank" rel="noreferrer">
                      View on GitHub <span>↗</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="section-block" id="experience">
            <SectionHeading eyebrow="CAREER JOURNEY" title="Experience & education" />
            <div className="timeline">
              {experience.map((item) => (
                <article className="section-card timeline-item" key={item.organization}>
                  <span className="timeline-dot" />
                  <div>
                    <p className="card-kicker">{item.duration}</p>
                    <h3>{item.title}</h3>
                    <p>{item.organization}</p>
                    <a className="text-link" href={item.certificate} target="_blank" rel="noreferrer">
                      View certificate <span>↗</span>
                    </a>
                  </div>
                </article>
              ))}
              <article className="section-card timeline-item">
                <span className="timeline-dot" />
                <div>
                  <p className="card-kicker">2022 – 2025</p>
                  <h3>Bachelor of Engineering – Information Technology</h3>
                  <p>Pune Vidyarthi Griha&apos;s College of Engineering &amp; S. S. Dhamankar Institute of Management, Nashik · CGPA 8.62</p>
                </div>
              </article>
            </div>
          </section>

          <section className="section-block" id="certifications">
            <SectionHeading eyebrow="CONTINUOUS LEARNING" title="Certifications" />
            <div className="certificate-grid">
              {certifications.map((certificate, index) => (
                <article className="section-card certificate-card" key={certificate.name}>
                  <span className="certificate-icon">✳</span>
                  <p className="card-kicker">CERTIFICATE 0{index + 1}</p>
                  <h3>{certificate.name}</h3>
                  <p className="muted">{certificate.issuer}</p>
                  <a className="text-link" href={certificate.href} target="_blank" rel="noreferrer">
                    View certificate <span>↗</span>
                  </a>
                </article>
              ))}
            </div>
          </section>

          <section hidden className="section-block coach-section" id="coach">
            <SectionHeading
              eyebrow="PRACTICE & GROW"
              title="English speaking coach"
              description="Practice an interview response or a short presentation. Audio stays in this browser unless you explicitly consent to send it for AI transcription and feedback."
            />
            <div className={`coach-grid${!aiConfigured && !coachResult ? " coach-grid--single" : ""}`}>
              <article className="section-card coach-card">
                <span className="coach-label">SPEAKING PRACTICE</span>
                <h3>One prompt at a time</h3>
                <p>Choose a practice style and time limit, then answer the prompt aloud in your own words.</p>
                <div className="coach-options">
                  <label>
                    Practice mode
                    <select value={practiceMode} onChange={(event) => setPracticeMode(event.target.value)} disabled={isRecording}>
                      {practiceModes.map((mode) => <option value={mode.value} key={mode.value}>{mode.label}</option>)}
                    </select>
                  </label>
                  <label>
                    Duration
                    <select value={practiceMinutes} onChange={(event) => setPracticeMinutes(Number(event.target.value))} disabled={isRecording}>
                      {[1, 2, 3, 5].map((minutes) => <option value={minutes} key={minutes}>{minutes} minute{minutes > 1 ? "s" : ""}</option>)}
                    </select>
                  </label>
                </div>
                <div className="practice-prompt">
                  <span className="card-kicker">YOUR PRACTICE PROMPT</span>
                  <p>{coachPrompts[practiceMode][0]}</p>
                </div>
                <div className="daily-challenge">
                  <span className="card-kicker">DAILY CHALLENGE</span>
                  <p>Speak for one minute about <strong>{dailyChallenges[challengeIndex].topic}</strong>.</p>
                  <small>Word of the day: <strong>{dailyChallenges[challengeIndex].word}</strong> — {dailyChallenges[challengeIndex].meaning}.</small>
                </div>
                <div className="recording-controls">
                  <span className={`recording-dot${isRecording ? " is-recording" : ""}`} />
                  <span className="recording-time">{formatTime(isRecording ? recordingSeconds : recordedSeconds)}</span>
                  {!isRecording ? (
                    <button className="button button--primary" type="button" onClick={() => void startRecording()}>Start speaking</button>
                  ) : (
                    <button className="button button--stop" type="button" onClick={stopRecording}>Stop speaking</button>
                  )}
                </div>
                {recordingUrl && <audio className="audio-player" controls src={recordingUrl}>Audio playback is not supported.</audio>}
                {recordingError && <p className="inline-error" role="alert">{recordingError}</p>}
                <label className="consent-control">
                  <input
                    type="checkbox"
                    checked={consentToSendAudio}
                    onChange={(event) => setConsentToSendAudio(event.target.checked)}
                    disabled={isRecording || coachBusy}
                  />
                  <span>
                    I agree to send my voice recording to Google Gemini&apos;s free tier. My voice may identify me, and Google may review or use free-tier content to improve its services. Google advises against submitting personal information; I will not include sensitive or confidential details. See{" "}
                    <a href="https://ai.google.dev/gemini-api/docs/terms" target="_blank" rel="noreferrer">Google&apos;s terms</a>.
                  </span>
                </label>
                <button
                  className="button button--primary analyze-button"
                  type="button"
                  onClick={() => void analyzePractice()}
                  disabled={!recording || coachBusy || !aiConfigured || !consentToSendAudio}
                >
                  {coachBusy ? "Analyzing…" : !aiConfigured ? "Add Gemini key to analyze" : "Analyze my speaking"} <span aria-hidden="true">↗</span>
                </button>
                <FormNotice notice={coachNotice} />
                <p className="privacy-note">Audio is sent only after consent. Your voice may identify you; Google may review or use free-tier content to improve its services. Do not record personal, sensitive, or confidential details. The backend does not save recordings or transcripts; your report history stays in this browser.</p>
              </article>
              {(aiConfigured || coachResult) && (
              <article className="section-card coach-setup">
                <span className="card-kicker">COACHING REPORT</span>
                <h3>{coachResult ? "Your speaking feedback" : "Feedback based on your response"}</h3>
                {coachResult ? (
                  <div className="feedback-report">
                    <p className="feedback-overview">{coachResult.feedback.overall_feedback}</p>
                    <div className="speech-metrics">
                      <div><strong>{coachResult.words_per_minute}</strong><span>words / min</span></div>
                      <div><strong>{coachResult.filler_word_count}</strong><span>filler phrases</span></div>
                      <div><strong>{coachResult.word_count}</strong><span>words</span></div>
                    </div>
                    <div className="transcript-box">
                      <span className="card-kicker">TRANSCRIPT</span>
                      <p>{coachResult.transcript}</p>
                    </div>
                    <div className="score-list">
                      {Object.entries({
                        Pronunciation: coachResult.feedback.scores.pronunciation,
                        Clarity: coachResult.feedback.scores.clarity,
                        Fluency: coachResult.feedback.scores.fluency,
                        Grammar: coachResult.feedback.scores.grammar,
                        Vocabulary: coachResult.feedback.scores.vocabulary,
                        "Answer structure": coachResult.feedback.scores.answer_structure,
                        "Speaking pace": coachResult.feedback.scores.speaking_pace,
                      }).map(([label, score]) => (
                        <div className="score-item" key={label}>
                          <span>{label}</span><strong>{score === null ? "Not assessed" : `${score}/10`}</strong>
                        </div>
                      ))}
                    </div>
                    <div className="feedback-lists">
                      <div><h4>What went well</h4><ul>{coachResult.feedback.strengths.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>
                      <div><h4>Try improving</h4><ul>{coachResult.feedback.improvements.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>
                    </div>
                    {coachResult.feedback.corrections.length > 0 && (
                      <div className="corrections">
                        <h4>Sentence improvements</h4>
                        {coachResult.feedback.corrections.map((item, index) => (
                          <div className="correction" key={`${index}-${item.original}`}>
                            <p><del>{item.original}</del></p><p><strong>{item.improved}</strong></p><small>{item.explanation}</small>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="next-exercise">
                      <h4>Practice next</h4>
                      <p>{coachResult.feedback.next_practice}</p>
                      {coachResult.feedback.suggested_exercises.map((item, index) => <p key={`${index}-${item}`}>• {item}</p>)}
                    </div>
                  </div>
                ) : (
                  <p>After you submit a recording, this section will show its transcript, measured speaking pace, useful feedback and suggested exercises. Pronunciation is marked “Not assessed” when only text transcription is available.</p>
                )}
                <div className="setup-status">
                  <span className={aiConfigured ? "is-ready" : ""} />
                  {aiConfigured ? (
                    "Gemini is configured on the backend"
                  ) : (
                    <>
                      Add GEMINI_API_KEY to backend/.env, then restart the backend.{" "}
                      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a free-tier key</a>.
                    </>
                  )}
                </div>
              </article>
              )}
            </div>
            <div className="practice-history section-card">
              <div className="history-heading">
                <div><p className="card-kicker">YOUR PRACTICE</p><h3>Progress history</h3></div>
                <span>{coachHistory.length} saved session{coachHistory.length === 1 ? "" : "s"}</span>
              </div>
              {coachHistory.length ? (
                <>
                  <div className="pace-chart" aria-label="Speaking pace trend, measured in words per minute">
                    {[...coachHistory].reverse().map((session, index, history) => {
                      const highestPace = Math.max(...history.map((item) => item.words_per_minute), 1);
                      const barHeight = Math.max(8, Math.min(100, session.words_per_minute / highestPace * 100));
                      return (
                        <div className="pace-bar-wrap" key={session.id} title={`${session.words_per_minute} words per minute`}>
                          <span className="pace-bar" style={{ height: `${barHeight}%` }} />
                          <small>{index + 1}</small>
                        </div>
                      );
                    })}
                  </div>
                  <div className="history-list">
                    {coachHistory.map((session) => (
                      <article className="history-row" key={session.id}>
                        <div><strong>{new Date(session.created_at).toLocaleDateString()}</strong><span>{session.words_per_minute} words/min · {session.word_count} words</span></div>
                        <p>{session.transcript}</p>
                      </article>
                    ))}
                  </div>
                </>
              ) : <p className="empty-reviews">Your saved practice sessions will appear here after an AI report is created.</p>}
            </div>
          </section>
          <section className="section-block" id="assistant">
            <SectionHeading eyebrow="ASK ANYTHING" title="AI assistant" description="Ask about Anand's portfolio or general topics. Answers about Anand stay grounded in the information on this site." />
            <article className="section-card assistant-card">
              <div className="assistant-avatar">AT</div>
              <div className="assistant-content">
                <span className="card-kicker">AI CHAT</span>
                <h3>Ask anything</h3>
                <p>Ask about Anand or any general topic. Portfolio answers use the facts on this site and won&apos;t invent project features or experience.</p>
                <div className="chat-messages" aria-live="polite">
                  {!chatMessages.length && <p className="chat-welcome">Hi! Ask about Anand&apos;s education, skills, projects, or contact details—or ask a general question.</p>}
                  {chatMessages.map((message, index) => (
                    <p className={`chat-message chat-message--${message.role}`} key={`${index}-${message.text}`}>{message.text}</p>
                  ))}
                  {chatBusy && <p className="chat-message chat-message--assistant">Thinking…</p>}
                </div>
                <form className="chat-form" onSubmit={(event) => void sendChatMessage(event)}>
                  <label className="visually-hidden" htmlFor="portfolio-question">Ask anything</label>
                  <input
                    id="portfolio-question"
                    value={chatQuestion}
                    onChange={(event) => setChatQuestion(event.target.value)}
                    placeholder="Ask anything…"
                    minLength={2}
                    maxLength={1500}
                    disabled={chatBusy}
                  />
                  <button className="button button--primary" type="submit" disabled={chatBusy}>Ask <span aria-hidden="true">↗</span></button>
                </form>
                <FormNotice notice={chatNotice} />
                <p className="privacy-note">{!apiOnline ? "The backend is not reachable. Start this project's backend to enable AI chat." : assistantChatAvailable === false ? chatRouteUnavailableMessage : aiConfigured ? "Questions are sent to Google Gemini through the backend. Google may review or use free-tier content to improve services; avoid personal, sensitive, or confidential details. The API key stays on the backend." : "AI chat needs a Gemini API key. Set GEMINI_API_KEY in backend/.env, then restart the backend to enable answers."}</p>
                <div className="suggested-questions" aria-label="Suggested questions">
                  {["What skills are listed?", "What projects are available?", "How can I get in touch?"].map((question) => (
                    <button type="button" onClick={() => setChatQuestion(question)} key={question}>{question}</button>
                  ))}
                </div>
              </div>
            </article>
          </section>

          <section className="section-block" id="reviews">
            <SectionHeading
              eyebrow="COMMUNITY"
              title="Reviews"
              description="Have we worked together? Share your feedback. Submissions are held for moderation before publication."
            />
            <form
              className="section-card form-card review-form"
              onSubmit={(event) => void handleForm(event, "/api/reviews", setReviewNotice, "Thanks for your review. It has been submitted for moderation.")}
            >
              <h3 className="review-form__title">Leave a review</h3>
              <div className="form-grid">
                <label>Name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
                <label>Rating
                  <select name="rating" defaultValue="5">
                    <option value="5">5 — Excellent</option>
                    <option value="4">4 — Very good</option>
                    <option value="3">3 — Good</option>
                    <option value="2">2 — Fair</option>
                    <option value="1">1 — Needs improvement</option>
                  </select>
                </label>
              </div>
              <label>Your review<textarea name="message" required minLength={10} maxLength={1500} rows={4} /></label>
              <label className="honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
              <div className="form-submit"><button className="button button--primary" type="submit">Submit review <span>↗</span></button><FormNotice notice={reviewNotice} /></div>
            </form>
            <div className="public-reviews" aria-live="polite">
              {publicReviews.length ? publicReviews.map((review) => (
                <article className="section-card public-review" key={review.id}>
                  <div className="review-rating" aria-label={`${review.rating} out of 5 stars`}>
                    {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                  </div>
                  <p>{review.message}</p>
                  <span>{review.name}</span>
                </article>
              )) : (
                <p className="empty-reviews">No published reviews yet. Submitted reviews are reviewed before they appear here.</p>
              )}
            </div>
          </section>

          <section className="section-block contact-section" id="contact">
            <SectionHeading eyebrow="CONTACT" title="Let’s make something useful." description="For opportunities, collaborations or questions, send a message or reach out through a social profile." />
            <div className="contact-grid">
              <div className="contact-details">
                <a className="contact-method section-card" href={`mailto:${profile.email}`}><span className="contact-method__label">EMAIL</span><strong>{profile.email}</strong><span className="contact-arrow">↗</span></a>
                <a className="contact-method section-card" href={profile.whatsapp} target="_blank" rel="noreferrer"><span className="contact-method__label">WHATSAPP</span><strong>{profile.phone}</strong><span className="contact-arrow">↗</span></a>
                <div className="section-card contact-social-card">
                  <span className="contact-method__label">ELSEWHERE</span>
                  {socials.map((social) => <a href={social.href} key={social.name} target="_blank" rel="noreferrer"><SocialIcon name={social.name} />{social.name}<span>↗</span></a>)}
                </div>
              </div>
              <form
                className="section-card form-card contact-form"
                onSubmit={(event) =>
                  void handleForm(
                    event,
                    "/api/contact",
                    setContactNotice,
                    "Your message was sent successfully. Thank you for reaching out.",
                    "Your message was saved, but the email notification could not be sent. Please try again later.",
                  )
                }
              >
                <p className="card-kicker">SEND A MESSAGE</p>
                <label>Your name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
                <label>Your email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
                <label>Message<textarea name="message" required minLength={10} maxLength={3000} rows={4} /></label>
                <label className="honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
                <div className="form-submit"><button className="button button--primary" type="submit">Send message <span>↗</span></button><FormNotice notice={contactNotice} /></div>
              </form>
            </div>
          </section>

          <section className="section-block" id="help">
            <SectionHeading eyebrow="QUICK GUIDE" title="How to use this portfolio" />
            <div className="help-grid">
              <article className="section-card help-card"><span>01</span><h3>Explore the portfolio</h3><p>Use the sidebar to jump to the overview, portfolio, reviews or contact sections. Project and certificate links open their original repositories and documents.</p></article>
              <article className="section-card help-card"><span>02</span><h3>Get in touch</h3><p>Use the email or WhatsApp links, or send a message through the contact form.</p></article>
              <article className="section-card help-card"><span>03</span><h3>Try the practice recorder</h3><p>Allow microphone access to record and play back a speaking practice clip. AI transcription and feedback need provider setup first.</p></article>
              <article className="section-card help-card"><span>04</span><h3>Glass mode</h3><p>Switch Glass mode in the sidebar to change the card treatment. Your preference is saved in this browser.</p></article>
            </div>
          </section>

          <footer className="footer">
            <a className="brand brand--footer" href="#overview"><span className="brand-mark">AT</span><span className="brand-name">Anand Thombre</span></a>
            <p>Love to turn ideas into reality...</p>
            <span>© {new Date().getFullYear()} Anand Thombre</span>
          </footer>
        </div>
      </main>
      {assistantOpen && (
        <section className="chat-widget" id="floating-chat-panel" aria-labelledby="floating-chat-title">
          <div className="chat-widget__header">
            <div className="assistant-avatar">AT</div>
            <div><strong id="floating-chat-title">AI assistant</strong><span>Ask anything</span></div>
            <button type="button" onClick={() => setAssistantOpen(false)} aria-label="Close portfolio chat">×</button>
          </div>
          <div className="chat-messages chat-widget__messages" aria-live="polite">
            {!chatMessages.length && <p className="chat-welcome">Ask about Anand&apos;s portfolio or any general topic.</p>}
            {chatMessages.map((message, index) => (
              <p className={`chat-message chat-message--${message.role}`} key={`widget-${index}-${message.text}`}>{message.text}</p>
            ))}
            {chatBusy && <p className="chat-message chat-message--assistant">Thinking…</p>}
          </div>
          <form className="chat-form" onSubmit={(event) => void sendChatMessage(event)}>
            <label className="visually-hidden" htmlFor="floating-portfolio-question">Ask anything</label>
            <input
              id="floating-portfolio-question"
              value={chatQuestion}
              onChange={(event) => setChatQuestion(event.target.value)}
              placeholder="Ask anything…"
              minLength={2}
              maxLength={1500}
              disabled={chatBusy}
            />
            <button className="button button--primary" type="submit" disabled={chatBusy}>Ask <span aria-hidden="true">↗</span></button>
          </form>
          <FormNotice notice={chatNotice} />
          <p className="chat-widget__privacy">
            {aiConfigured ? (
              "Questions are sent to Google Gemini; free-tier content may be reviewed or used to improve services. Avoid personal or confidential information."
            ) : (
              <>
                AI answers need a Gemini key in backend/.env. Get a free-tier key from{" "}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a>,
                add it as GEMINI_API_KEY, then restart the backend.
              </>
            )}
          </p>
        </section>
      )}
      <button
        className="floating-chat"
        type="button"
        aria-expanded={assistantOpen}
        aria-controls="floating-chat-panel"
        aria-label={assistantOpen ? "Close AI assistant" : "Open AI assistant"}
        onClick={() => setAssistantOpen((open) => !open)}
      >
        <span aria-hidden="true">✦</span> Ask anything
      </button>
    </div>
  );
}
