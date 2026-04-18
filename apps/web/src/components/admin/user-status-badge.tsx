import { Badge } from "@/components/ui/badge";

export function UserStatusBadge({ isBanned }: { isBanned: boolean }) {
	if (isBanned) {
		return <Badge variant="destructive">Banned</Badge>;
	}

	return (
		<Badge
			className="bg-green-500/10 text-green-600 dark:text-green-400"
			variant="outline"
		>
			Active
		</Badge>
	);
}
