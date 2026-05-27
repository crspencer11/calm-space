import { MOOD_LABELS, UI_COPY } from '../config/session';
import type { SavedSession } from '../lib/session-storage';
import { exportSessionJson } from '../lib/session-storage';
import styles from './SessionSummary.module.css';

type SessionSummaryProps = {
	session: SavedSession;
	summary: string | null;
	loading?: boolean;
	onDone: () => void;
};

export function SessionSummary({ session, summary, loading, onDone }: SessionSummaryProps) {
	const minutes = Math.max(1, Math.round(session.durationMs / 60000));

	return (
		<div className={styles.card}>
			<h2 className={styles.heading}>Session complete</h2>
			<p className={styles.meta}>
				{session.mood != null && `${MOOD_LABELS[session.mood]} · `}
				{minutes} min · {session.messages.length} messages
				{session.audioOnly && ' · voice-only'}
			</p>

			{loading ? (
				<p className={styles.loading}>Generating your private recap…</p>
			) : (
				summary && <p className={styles.summary}>{summary}</p>
			)}

			<div className={styles.actions}>
				<button type="button" className={styles.secondaryBtn} onClick={() => exportSessionJson(session)}>
					{UI_COPY.exportNotes}
				</button>
				<button type="button" className={styles.primaryBtn} onClick={onDone}>
					Done
				</button>
			</div>
		</div>
	);
}
