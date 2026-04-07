import { Badge } from "@/components/ui/badge";
import type { ClubMemberRole } from "./club-content.types";

const ROLE_BADGE_VARIANTS = {
	OWNER: "default",
	ADMIN: "secondary",
	MEMBER: "outline",
} as const satisfies Record<
	ClubMemberRole,
	"default" | "secondary" | "outline"
>;

const ROLE_BADGE_LABELS = {
	OWNER: "Owner",
	ADMIN: "Admin",
	MEMBER: "Member",
} as const satisfies Record<ClubMemberRole, string>;

export function RoleBadge({ role }: { role: ClubMemberRole }) {
	return (
		<Badge className="text-[10px]" variant={ROLE_BADGE_VARIANTS[role]}>
			{ROLE_BADGE_LABELS[role]}
		</Badge>
	);
}
