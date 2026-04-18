import { Ban, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { User } from "./users-content.types";

interface UserActionButtonsProps {
	user: User;
	onBan: (user: User) => void;
	onUnban: (user: User) => void;
}

export function UserActionButtons({
	user,
	onBan,
	onUnban,
}: UserActionButtonsProps) {
	if (user.isAdmin) {
		return <span className="text-muted-foreground text-sm">Protected</span>;
	}

	if (user.isBanned) {
		return (
			<Button onClick={() => onUnban(user)} size="sm" variant="outline">
				<Shield className="mr-1 h-4 w-4" />
				Unban
			</Button>
		);
	}

	return (
		<Button onClick={() => onBan(user)} size="sm" variant="destructive">
			<Ban className="mr-1 h-4 w-4" />
			Ban
		</Button>
	);
}
