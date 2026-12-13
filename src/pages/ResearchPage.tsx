import { useEffect, useRef, useState } from "react";
import { checkEmail } from "../research/email";
import { reserveScrollRoom, scrollElementToTop } from "../research/scroll";
import logoImg from "../assets/logo-mark.png";
import "../Components/WaitlistSection/Survey.css";
import "./ResearchPage.css";
import EddieMoment from "../Components/Research/EddieMoment";
import QuestionScreen from "../Components/Research/QuestionScreen";
import { questionnaire } from "../research/config";
import { blankAnswer, hasAnswer, prune, submissionAnswers } from "../research/state";
import { copySurveyLink, friendShareUrl, shareSurveyLink, type ShareOutcome } from "../research/share";
import { researchEnabled, submitResearch } from "../research/submit";
import type { Answer, Answers } from "../research/types";

const { questions, id, version, cohort: defaultCohort } = questionnaire;
const cleanSlug = (v: string | null, fallback: string) => (v && /^[a-z0-9][a-z0-9-]{0,39}$/i.test(v) ? v.toLowerCase() : fallback);
function campaignFromHash() {
	const params = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
	return { cohort: cleanSlug(params.get("cohort"), defaultCohort), campaign: cleanSlug(params.get("campaign"), "winter-2026") };
}
export default function ResearchPage() {
	const [step, setStep] = useState(-1);
	const [answers, setAnswers] = useState<Answers>({});
	const [campaign] = useState(campaignFromHash);
	const [started, setStarted] = useState(0);
	const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [receipt, setReceipt] = useState("");
	const [attempted, setAttempted] = useState(false);
	const [honeypot, setHoneypot] = useState("");
	const [email, setEmail] = useState("");
	const [emailError, setEmailError] = useState("");
	const [shareNote, setShareNote] = useState("");
	const inFlight = useRef(false);
	const navigated = useRef(false);
	const progressRef = useRef<HTMLDivElement>(null);
	const current = questions[step];
	useEffect(() => {
		if (!navigated.current) return;
		navigated.current = false;
		// Inside the questionnaire, start at the progress bar so the brand header and preview banner stay out of view.
		if (step >= 0 && !receipt && progressRef.current) {
			const page = progressRef.current.closest<HTMLElement>(".research-page");
			if (page) reserveScrollRoom(progressRef.current, page);
			scrollElementToTop(progressRef.current);
		}
		else window.scrollTo({ top: 0, behavior: "instant" });
		document.getElementById("research-question-heading")?.focus({ preventScroll: true });
	}, [step, receipt]);
	useEffect(() => {
		window.scrollTo({ top: 0, behavior: "instant" });
	}, []);
	const change = (key: string, a: Answer) => {
		setAnswers((old) => prune(questions, { ...old, [key]: a }));
		setError("");
	};
	const navigate = (next: number) => {
		navigated.current = true;
		setStep(next);
		setError("");
	};
	const restart = () => {
		if (loading || inFlight.current || attempted) return;

		if (!window.confirm("Start over? All your answers will be cleared.")) return;

		setAnswers({});
		setEmail("");
		setEmailError("");
		setStep(-1);
		setStarted(0);
		setSubmissionId(crypto.randomUUID());
		setError("");
		setReceipt("");
		setAttempted(false);

		navigated.current = true;
	};
	const advance = (skip = false) => {
		if (!current || loading) return;
		setAnswers((old) => {
			const a = old[current.id];
			return prune(questions, {
				...old,
				[current.id]: skip
					? { ...blankAnswer(), status: "skipped" }
					: a && hasAnswer(a)
						? { ...a, status: "done" }
						: { ...blankAnswer(), status: "skipped" },
			});
		});
		navigate(step + 1);
	};
	const runShare = async (action: (url: string) => Promise<ShareOutcome>) => {
		const outcome = await action(friendShareUrl(campaign.cohort));
		if (outcome === "cancelled") return;
		setShareNote(
			outcome === "copied"
				? "Link copied. Send it to a friend!"
				: outcome === "failed"
					? "We couldn't copy the link. Please try again."
					: "",
		);
	};
	const finish = async () => {
		if (inFlight.current || !researchEnabled || !current) return;
		const emailCheck = checkEmail(email);
		if (!emailCheck.ok) return;
		inFlight.current = true;
		setAttempted(true);
		setLoading(true);
		setError("");
		try {
			const receiptId = await submitResearch({
				questionnaireId: id,
				version,
				...campaign,
				submissionId,
				elapsedSeconds: Math.max(0, Math.round((Date.now() - started) / 1000)),
				answers: submissionAnswers(questions, answers),
				website: honeypot,
				...(emailCheck.value ? { email: emailCheck.value } : {}),
			});
			navigated.current = true;
			setReceipt(receiptId);
		} catch (err) {
			setError(
				err instanceof Error && err.name === "Error"
					? err.message
					: "We could not confirm delivery. Your answers are still here; please retry.",
			);
		} finally {
			inFlight.current = false;
			setLoading(false);
		}
	};
	return (
		<main className="research-page">
			<div className="research-shell">
				<header className="research-brand">
					<img src={logoImg} alt="" />
					<span>Nothing To Wear</span>
					<small>Customer research</small>
				</header>
				{!researchEnabled && (
					<p className="research-preview" role="note">
						Preview mode · Answers are not sent or stored.
					</p>
				)}
				{receipt ? (
					<section className="research-welcome">
						<EddieMoment pose="delight" />
						<h1 id="research-question-heading" tabIndex={-1}>
							That's a wrap, darling.
						</h1>
						<p>Thank you. Your research response has been saved.</p>
						<p>{questionnaire.postSubmit.prompt} Join our separate early-access list for opportunities to participate.</p>
						<div className="research-share">
							<h2>Good things are better shared.</h2>
							<p>Have a friend who also has a closet full of clothes and nothing to wear? We'd love to hear from them.</p>
							<button type="button" className="research-primary" onClick={() => runShare(shareSurveyLink)}>
								Share with a friend
							</button>
							<button type="button" className="research-link" onClick={() => runShare(copySurveyLink)}>
								Copy survey link
							</button>
							<p className="research-hint" role="status" aria-live="polite">
								{shareNote}
							</p>
						</div>
						<a href="/#waitlist-section" className="research-primary">
							Explore early access
						</a>
						<a className="research-link" href="/">
							Back to Nothing To Wear
						</a>
					</section>
				) : step < 0 ? (
					<section className="research-welcome">
						<EddieMoment pose="thinking">Let's get to know your closet…</EddieMoment>
						<h1 id="research-question-heading" tabIndex={-1}>
							Your Wardrobe,
							<br />
							Your Way.
						</h1>
						<p>
							A 20-question survey to help shape the future of Nothing To Wear. Share your wardrobe habits, memories and
							discoveries.
						</p>
						<p className="research-hint">
							All questions are optional, and sharing your email is optional too. Please avoid identifying other people in
							open-text answers. Your responses are used for product research; joining early access is separate.
						</p>
						<div className="research-email">
							<label htmlFor="research-email-input">Your email</label>
							<p id="research-email-help" className="research-hint">
								Leave your email if you'd like an invitation to try Nothing To Wear or participate in future research.
								We only use it to contact you about Nothing To Wear; it does not connect to or give us access to your
								Gmail or any other account.
							</p>
							<input
								id="research-email-input"
								type="email"
								inputMode="email"
								autoComplete="email"
								autoCapitalize="none"
								spellCheck={false}
								maxLength={254}
								placeholder="you@example.com"
								value={email}
								aria-describedby={emailError ? "research-email-help research-email-error" : "research-email-help"}
								aria-invalid={emailError ? true : undefined}
								onChange={(e) => {
									setEmail(e.target.value);
									setEmailError("");
								}}
							/>
							{emailError && (
								<p id="research-email-error" className="research-error" role="alert">
									{emailError}
								</p>
							)}
						</div>
						<button
							type="button"
							className="research-primary"
							onClick={() => {
								if (!checkEmail(email).ok) {
									setEmailError("That email doesn't look right. Check it, or clear the field to skip.");
									document.getElementById("research-email-input")?.focus();
									return;
								}
								if (!started) setStarted(Date.now());
								navigate(0);
							}}
						>
							Start the survey →
						</button>
						<a className="research-link" href="#privacy" target="_blank" rel="noopener noreferrer">
							Privacy policy
						</a>
						<a className="research-link" href="/">
							Back to Nothing To Wear
						</a>
					</section>
				) : (
					current && (
						<>
							<div className="research-progress" ref={progressRef}>
								<div>
									<span>
										{step + 1} of {questions.length}
									</span>
									<span>{Math.round(((step + 1) / questions.length) * 100)}%</span>
								</div>
								<progress value={step + 1} max={questions.length} aria-label="Survey progress" />
							</div>
							<fieldset className="research-fieldset" disabled={loading || attempted}>
								<QuestionScreen key={current.id} question={current} answers={answers} onChange={change} />
							</fieldset>
							{error && (
								<p className="research-error" role="alert">
									{error}
								</p>
							)}
							<div className="research-hp" aria-hidden="true">
								<label>
									Leave this field empty
									<input
										type="text"
										name="research-website"
										tabIndex={-1}
										autoComplete="off"
										value={honeypot}
										onChange={e => setHoneypot(e.target.value)}
									/>
								</label>
							</div>
							<nav className={`research-nav${step === questions.length - 1 ? " research-nav--final" : ""}`} aria-label="Survey navigation">
								<button type="button" className="research-link" disabled={loading || attempted} onClick={restart}>
									↻ Start Over
								</button>
								<button
									type="button"
									className="research-link"
									disabled={loading || attempted}
									onClick={() => navigate(step - 1)}
								>
									← Back
								</button>
								{step < questions.length - 1 && (
									<button
										type="button"
										className="research-link"
										disabled={loading}
										onClick={() => advance(true)}
									>
										Skip
									</button>
								)}
								{step < questions.length - 1 ? (
									<button type="button" className="research-primary" onClick={() => advance()}>
										Continue →
									</button>
								) : (
									<button
										type="button"
										className="research-primary"
										disabled={!researchEnabled || loading}
										onClick={finish}
									>
										{loading ? "Submitting…" : attempted ? "Retry submission" : "Submit my answers ✓"}
									</button>
								)}
							</nav>
							{step === questions.length - 1 && !researchEnabled && (
								<p className="research-hint">
									Submission will be available after the research form is connected and verified.
								</p>
							)}
							{attempted && !loading && !receipt && (
								<p className="research-hint">
									Retry uses the same submission ID to avoid creating a duplicate. Answers are locked during retry
									to keep the submitted version consistent.
								</p>
							)}
						</>
					)
				)}
			</div>
		</main>
	);
}
