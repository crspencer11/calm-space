import { MOOD_LABELS, UI_COPY } from '../config/session';
import { getSessions } from '../lib/session-storage';
import styles from './SessionHistory.module.css';

type SessionHistoryProps = {
	onBack: () => void;
};

export function SessionHistory({ onBack }: SessionHistoryProps) {
	const sessions = getSessions();

	return (
		<div className={styles.card}>
			<h2 className={styles.heading}>{UI_COPY.sessionHistory}</h2>

			{sessions.length === 0 ? (
				<p className={styles.empty}>No saved sessions yet. Enable local note saving on the welcome screen.</p>
			) : (
				<ul className={styles.list}>
					{sessions.map((s) => (
						<li key={s.id} className={styles.item}>
							<div className={styles.itemDate}>{new Date(s.startedAt).toLocaleString()}</div>
							<div className={styles.itemMeta}>
								{s.mood != null && `${MOOD_LABELS[s.mood]} · `}
								{Math.max(1, Math.round(s.durationMs / 60000))} min · {s.messages.length} messages
							</div>
							{s.summary && <div className={styles.itemMeta}>{s.summary.slice(0, 120)}…</div>}
						</li>
					))}
				</ul>
			)}

			<button type="button" className={styles.backBtn} onClick={onBack}>
				← Back
			</button>
		</div>
	);
}
