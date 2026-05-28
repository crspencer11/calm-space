import { CVIProvider } from './cvi/components/cvi-provider';
import { Conversation } from './cvi/components/conversation';
import type { ChatMessage } from '../types/chat';

export type SessionViewProps = {
	conversationUrl: string;
	audioOnly: boolean;
	sessionStartedAt: number;
	onSessionEnd: (payload: { messages: ChatMessage[]; startedAt: number }) => void;
	onLeave: () => void;
};

export function SessionView({
	conversationUrl,
	audioOnly,
	sessionStartedAt,
	onSessionEnd,
	onLeave,
}: SessionViewProps) {
	return (
		<CVIProvider>
			<Conversation
				conversationUrl={conversationUrl}
				audioOnly={audioOnly}
				sessionStartedAt={sessionStartedAt}
				onSessionEnd={onSessionEnd}
				onLeave={onLeave}
			/>
		</CVIProvider>
	);
}
