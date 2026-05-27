import { useEffect, useState } from 'react';
import { MOOD_LABELS, UI_COPY } from '../config/session';
import {
	addReminder,
	getReminders,
	removeReminder,
	type ScheduledReminder,
} from '../lib/session-storage';
import styles from './MoodCheckIn.module.css';

type MoodCheckInProps = {
	onBegin: (opts: { mood: number; audioOnly: boolean }) => void;
	onBack: () => void;
	loading?: boolean;
};

export function MoodCheckIn({ onBegin, onBack, loading }: MoodCheckInProps) {
	const [mood, setMood] = useState<number | null>(null);
	const [audioOnly, setAudioOnly] = useState(false);
	const [reminders, setReminders] = useState<ScheduledReminder[]>(getReminders);
	const [scheduleAt, setScheduleAt] = useState('');

	useEffect(() => {
		const interval = setInterval(() => {
			const now = Date.now();
			const due = getReminders().filter((r) => r.scheduledFor <= now);
			for (const r of due) {
				if ('Notification' in window && Notification.permission === 'granted') {
					new Notification('CalmSpace reminder', { body: r.label });
				}
				removeReminder(r.id);
			}
			setReminders(getReminders());
		}, 30_000);
		return () => clearInterval(interval);
	}, []);

	const handleSchedule = async () => {
		if (!scheduleAt) return;

		if ('Notification' in window && Notification.permission === 'default') {
			await Notification.requestPermission();
		}

		const scheduledFor = new Date(scheduleAt).getTime();
		if (Number.isNaN(scheduledFor) || scheduledFor <= Date.now()) return;

		const reminder: ScheduledReminder = {
			id: crypto.randomUUID(),
			scheduledFor,
			label: 'Time for a check-in with your companion.',
		};
		addReminder(reminder);
		setReminders(getReminders());
		setScheduleAt('');
	};

	return (
		<div className={styles.card}>
			<h2 className={styles.heading}>How are you feeling right now?</h2>
			<p className={styles.subheading}>This helps your companion meet you where you are.</p>

			<div className={styles.scale} role="group" aria-label="Mood scale from 1 to 5">
				{([1, 2, 3, 4, 5] as const).map((value) => (
					<button
						key={value}
						type="button"
						className={`${styles.moodBtn} ${mood === value ? styles.moodBtnActive : ''}`}
						onClick={() => setMood(value)}
						aria-pressed={mood === value}
						aria-label={`Mood ${value}: ${MOOD_LABELS[value]}`}
					>
						{value}
					</button>
				))}
			</div>
			<p className={styles.moodLabel}>{mood != null ? MOOD_LABELS[mood] : 'Select a number'}</p>

			<div className={styles.options}>
				<label className={styles.toggleRow}>
					<span>Voice-only session (hide video)</span>
					<input type="checkbox" checked={audioOnly} onChange={(e) => setAudioOnly(e.target.checked)} />
				</label>
			</div>

			<div className={styles.scheduleSection}>
				<p className={styles.scheduleTitle}>{UI_COPY.scheduleReminder}</p>
				<div className={styles.scheduleRow}>
					<input
						type="datetime-local"
						className={styles.datetimeInput}
						value={scheduleAt}
						onChange={(e) => setScheduleAt(e.target.value)}
						min={new Date().toISOString().slice(0, 16)}
					/>
					<button type="button" className={styles.smallBtn} onClick={handleSchedule}>
						Set
					</button>
				</div>
				{reminders.length > 0 && (
					<ul className={styles.reminderList}>
						{reminders.map((r) => (
							<li key={r.id}>
								<span>{new Date(r.scheduledFor).toLocaleString()}</span>
								<button type="button" onClick={() => { removeReminder(r.id); setReminders(getReminders()); }}>
									Remove
								</button>
							</li>
						))}
					</ul>
				)}
			</div>

			<div className={styles.actions}>
				<button
					type="button"
					className={styles.primaryBtn}
					disabled={mood == null || loading}
					onClick={() => mood != null && onBegin({ mood, audioOnly })}
				>
					{loading ? 'Starting…' : UI_COPY.beginSession}
				</button>
				<button type="button" className={styles.backBtn} onClick={onBack}>
					← Back
				</button>
			</div>
		</div>
	);
}
