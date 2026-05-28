import React, { lazy, Suspense, useCallback, useState } from 'react';
import type { ChatMessage } from './types/chat';
import { PreSessionScreen } from './components/PreSessionScreen';
import { MoodCheckIn } from './components/MoodCheckIn';
import { SessionSummary } from './components/SessionSummary';
import { SessionHistory } from './components/SessionHistory';
import { APP_NAME, UI_COPY } from './config/session';

const SessionView = lazy(() =>
	import('./components/SessionView').then((m) => ({ default: m.SessionView }))
);
import { createConversation, fetchSessionSummary } from './lib/api';
import { trackEvent } from './lib/analytics';
import { getUserId } from './lib/user-id';
import { getSessions, saveSession, type SavedSession } from './lib/session-storage';
import styles from './App.module.css';

type Screen = 'welcome' | 'mood' | 'session' | 'summary' | 'history';

const App: React.FC = () => {
	const [screen, setScreen] = useState<Screen>('welcome');
	const [conversationUrl, setConversationUrl] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const [displayName, setDisplayName] = useState('');
	const [mood, setMood] = useState<number | null>(null);
	const [audioOnly, setAudioOnly] = useState(false);

	const [completedSession, setCompletedSession] = useState<SavedSession | null>(null);
	const [summary, setSummary] = useState<string | null>(null);
	const [summaryLoading, setSummaryLoading] = useState(false);

	const [sessionStartedAt, setSessionStartedAt] = useState(0);

	const handlePreSessionContinue = (opts: { displayName: string; saveNotes: boolean }) => {
		setDisplayName(opts.displayName);
		setError(null);
		setScreen('mood');
		trackEvent('pre_session_acknowledged', { saveNotes: opts.saveNotes });
	};

	const handleBeginSession = async (opts: { mood: number; audioOnly: boolean }) => {
		setMood(opts.mood);
		setAudioOnly(opts.audioOnly);
		setLoading(true);
		setError(null);

		try {
			const result = await createConversation({
				mood: opts.mood,
				audioOnly: opts.audioOnly,
				displayName,
				userId: getUserId(),
				isReturnVisit: getSessions().length > 0,
			});

			setSessionStartedAt(Date.now());
			setConversationUrl(result.conversation_url);
			setScreen('session');
			trackEvent('session_started', { mood: opts.mood, audioOnly: opts.audioOnly });
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Failed to start session');
			trackEvent('session_start_failed', { error: String(err) });
		} finally {
			setLoading(false);
		}
	};

	const handleSessionEnd = useCallback(
		async (payload: { messages: ChatMessage[]; startedAt: number }) => {
			const endedAt = Date.now();
			const durationMs = endedAt - payload.startedAt;

			const session: SavedSession = {
				id: crypto.randomUUID(),
				startedAt: payload.startedAt,
				endedAt,
				mood,
				audioOnly,
				messages: payload.messages,
				summary: null,
				durationMs,
			};

			setCompletedSession(session);
			setConversationUrl(null);
			setScreen('summary');
			setSummaryLoading(true);
			setSummary(null);

			trackEvent('session_ended', {
				durationMs,
				messageCount: payload.messages.length,
				mood,
				audioOnly,
			});

			try {
				const result = await fetchSessionSummary({
					transcript: payload.messages.map((m) => ({ role: m.role, text: m.text })),
					mood,
					durationMs,
				});
				session.summary = result.summary;
				setSummary(result.summary);
				saveSession(session);
				trackEvent('summary_generated', { source: result.source });
			} catch {
				setSummary(null);
				saveSession(session);
			} finally {
				setSummaryLoading(false);
			}
		},
		[mood, audioOnly]
	);

	const handleSummaryDone = () => {
		setCompletedSession(null);
		setSummary(null);
		setMood(null);
		setScreen('welcome');
	};

	return (
		<div className={styles.appShell}>
				{screen !== 'session' && (
					<>
						<h1 className={styles.title}>{APP_NAME}</h1>
						<p className={styles.subtitle}>A calm space to talk with your AI companion</p>
					</>
				)}

				{error && screen !== 'session' && <p className={styles.error}>{error}</p>}

				{screen === 'welcome' && (
					<PreSessionScreen
						onContinue={handlePreSessionContinue}
						onViewHistory={() => setScreen('history')}
					/>
				)}

				{screen === 'mood' && (
					<MoodCheckIn
						onBegin={handleBeginSession}
						onBack={() => setScreen('welcome')}
						loading={loading}
					/>
				)}

				{screen === 'session' && conversationUrl && (
					<div className={styles.conversationWrap}>
						<Suspense
							fallback={
								<div className={styles.loading}>
									<div className={styles.spinner} aria-hidden />
									<p>{UI_COPY.connecting}</p>
								</div>
							}
						>
							<SessionView
								conversationUrl={conversationUrl}
								audioOnly={audioOnly}
								sessionStartedAt={sessionStartedAt}
								onSessionEnd={handleSessionEnd}
								onLeave={() => {
									setConversationUrl(null);
									setScreen('welcome');
								}}
							/>
						</Suspense>
					</div>
				)}

				{screen === 'summary' && completedSession && (
					<SessionSummary
						session={completedSession}
						summary={summary}
						loading={summaryLoading}
						onDone={handleSummaryDone}
					/>
				)}

				{screen === 'history' && <SessionHistory onBack={() => setScreen('welcome')} />}
		</div>
	);
};

export default App;
