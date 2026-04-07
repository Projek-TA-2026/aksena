import type {
	ClubMember,
	ClubUserRole,
	ManageableClubRole,
} from "./club-content.types";

import { MemberCard } from "./club-member-card";

export function MembersTab({
	members,
	currentUserRole,
	isUpdating,
	onRoleChange,
}: {
	members: ClubMember[];
	currentUserRole?: ClubUserRole | null;
	isUpdating: boolean;
	onRoleChange: (memberId: string, role: ManageableClubRole) => void;
}) {
	return (
		<div className="grid gap-3 sm:grid-cols-2">
			{members.map((member) => (
				<MemberCard
					currentUserRole={currentUserRole}
					isUpdating={isUpdating}
					key={member.id}
					member={member}
					onRoleChange={(role) => onRoleChange(member.id, role)}
				/>
			))}
		</div>
	);
}
