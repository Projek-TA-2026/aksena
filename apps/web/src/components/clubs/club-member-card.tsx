import { Settings } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type {
	ClubMember,
	ClubUserRole,
	ManageableClubRole,
} from "./club-content.types";
import { RoleBadge } from "./club-role-badge";

export function MemberCard({
	member,
	currentUserRole,
	onRoleChange,
	isUpdating,
}: {
	member: ClubMember;
	currentUserRole?: ClubUserRole | null;
	onRoleChange: (role: ManageableClubRole) => void;
	isUpdating: boolean;
}) {
	return (
		<div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#1a2332] p-3">
			<div className="flex items-center gap-3">
				<Avatar className="h-10 w-10">
					<AvatarImage src={member.user.image ?? undefined} />
					<AvatarFallback>
						{member.user.name?.slice(0, 2).toUpperCase() ?? "??"}
					</AvatarFallback>
				</Avatar>
				<div>
					<p className="font-medium text-sm text-white">
						{member.user.name ?? "Anonim"}
					</p>
					<RoleBadge role={member.role} />
				</div>
			</div>
			{currentUserRole === "OWNER" && member.role !== "OWNER" && (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button disabled={isUpdating} size="xs" variant="ghost">
							<Settings className="h-3 w-3" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem
							disabled={member.role === "ADMIN"}
							onClick={() => onRoleChange("ADMIN")}
						>
							Jadikan Admin
						</DropdownMenuItem>
						<DropdownMenuItem
							disabled={member.role === "MEMBER"}
							onClick={() => onRoleChange("MEMBER")}
						>
							Jadikan Member
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
}
