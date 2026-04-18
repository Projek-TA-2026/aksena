export interface User {
	id: string;
	name: string | null;
	email: string;
	image: string | null;
	isAdmin: boolean;
	isBanned: boolean;
	bannedAt: Date | null;
	banReason: string | null;
	createdAt: Date;
}
