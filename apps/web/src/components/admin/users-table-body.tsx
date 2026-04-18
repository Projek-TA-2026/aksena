import { ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { UserActionButtons } from "./user-action-buttons";
import { UserStatusBadge } from "./user-status-badge";
import type { User } from "./users-content.types";

interface TableBodyProps {
	isLoading: boolean;
	users: User[];
	onBan: (user: User) => void;
	onUnban: (user: User) => void;
	formatDate: (date: Date) => string;
}

export function TableBody({
	isLoading,
	users,
	onBan,
	onUnban,
	formatDate,
}: TableBodyProps) {
	if (isLoading) {
		return (
			<tr>
				<td className="px-4 py-8 text-center text-muted-foreground" colSpan={5}>
					Loading users...
				</td>
			</tr>
		);
	}

	if (users.length === 0) {
		return (
			<tr>
				<td className="px-4 py-8 text-center text-muted-foreground" colSpan={5}>
					No users found
				</td>
			</tr>
		);
	}

	return users.map((user) => (
		<tr className="border-b last:border-b-0" key={user.id}>
			<td className="px-4 py-3">
				<div className="flex items-center gap-3">
					<Avatar className="h-9 w-9">
						<AvatarImage src={user.image ?? undefined} />
						<AvatarFallback>
							{user.name?.slice(0, 2).toUpperCase() ?? "U"}
						</AvatarFallback>
					</Avatar>
					<div className="flex items-center gap-2">
						<span className="font-medium text-sm">
							{user.name ?? "No name"}
						</span>
						{user.isAdmin && (
							<Badge className="gap-1" variant="secondary">
								<ShieldCheck className="h-3 w-3" />
								Admin
							</Badge>
						)}
					</div>
				</div>
			</td>
			<td className="px-4 py-3 text-muted-foreground text-sm">{user.email}</td>
			<td className="px-4 py-3 text-muted-foreground text-sm">
				{formatDate(user.createdAt)}
			</td>
			<td className="px-4 py-3">
				<UserStatusBadge isBanned={user.isBanned} />
			</td>
			<td className="px-4 py-3 text-right">
				<UserActionButtons onBan={onBan} onUnban={onUnban} user={user} />
			</td>
		</tr>
	));
}
