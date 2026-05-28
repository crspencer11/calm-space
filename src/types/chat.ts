export type ChatRole = 'user' | 'replica';

export type ChatMessage = {
	id: string;
	role: ChatRole;
	text: string;
	createdAt: number;
};
