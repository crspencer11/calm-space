import { useState } from 'react';
import { APP_NAME, DISCLAIMER } from '../config/session';
import { getDisplayName, setDisplayName } from '../lib/user-id';
import { getSaveConsent, setSaveConsent } from '../lib/session-storage';
import styles from './PreSessionScreen.module.css';

type PreSessionScreenProps = {
	onContinue: (opts: { displayName: string; saveNotes: boolean }) => void;
	onViewHistory?: () => void;
};

export function PreSessionScreen({ onContinue, onViewHistory }: PreSessionScreenProps) {
	const [displayName, setDisplayNameLocal] = useState(getDisplayName() ?? '');
	const [acknowledged, setAcknowledged] = useState(false);
	const [saveNotes, setSaveNotesLocal] = useState(getSaveConsent());

	const handleContinue = () => {
		const name = displayName.trim() || 'Friend';
		setDisplayName(name);
		setSaveConsent(saveNotes);
		onContinue({ displayName: name, saveNotes });
	};

	return (
		<div className={styles.card}>
			<h2 className={styles.heading}>{DISCLAIMER.title}</h2>
			<p className={styles.body}>
				<strong>{APP_NAME}</strong> — {DISCLAIMER.body}
			</p>
			<ul className={styles.list}>
				{DISCLAIMER.bullets.map((bullet) => (
					<li key={bullet}>{bullet}</li>
				))}
			</ul>

			<div className={styles.crisis}>
				<p className={styles.crisisTitle}>Crisis resources</p>
				<ul className={styles.crisisLinks}>
					{DISCLAIMER.crisisLinks.map((link) => (
						<li key={link.href}>
							<a href={link.href} target="_blank" rel="noopener noreferrer">
								{link.label}
							</a>
						</li>
					))}
				</ul>
			</div>

			<div className={styles.field}>
				<label className={styles.label} htmlFor="display-name">
					What should your companion call you? (optional)
				</label>
				<input
					id="display-name"
					className={styles.input}
					value={displayName}
					onChange={(e) => setDisplayNameLocal(e.target.value)}
					placeholder="Your first name"
					maxLength={40}
				/>
			</div>

			<label className={styles.checkboxRow}>
				<input type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
				<span>I understand this is not emergency care or licensed therapy.</span>
			</label>

			<label className={styles.checkboxRow}>
				<input type="checkbox" checked={saveNotes} onChange={(e) => setSaveNotesLocal(e.target.checked)} />
				<span>Save session notes locally on this device (transcript + summary).</span>
			</label>

			<div className={styles.actions}>
				<button
					type="button"
					className={styles.primaryBtn}
					disabled={!acknowledged}
					onClick={handleContinue}
				>
					Continue
				</button>
				{onViewHistory && (
					<button type="button" className={styles.secondaryBtn} onClick={onViewHistory}>
						View past sessions
					</button>
				)}
			</div>
		</div>
	);
}
