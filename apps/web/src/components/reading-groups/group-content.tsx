"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { orpc } from "@/utils/orpc";
import { ActionButtons } from "./action-buttons";
import { DiscussionSection } from "./discussion-section";
import type { GroupContentProps } from "./group-content.types";
import { GroupHeader } from "./group-header";
import { LoadingSkeleton } from "./loading-skeleton";
import { MemberList } from "./member-list";
import { ProgressOverview } from "./progress-overview";

export function GroupContent({
	group: initialGroup,
	groupId,
}: GroupContentProps) {
	const router = useRouter();
	const { data: group, isLoading } = useQuery(
		orpc.community.getReadingGroupById.queryOptions({
			input: { groupId },
			initialData: () => initialGroup,
		})
	);

	if (isLoading || !group) {
		return <LoadingSkeleton />;
	}

	return (
		<div className="container mx-auto space-y-8 p-6 pb-20">
			<GroupHeader group={group} onBack={() => router.back()} />

			<div className="grid gap-8 lg:grid-cols-3">
				<div className="space-y-6 lg:col-span-2">
					<ProgressOverview group={group} />
					<DiscussionSection
						groupId={groupId}
						isMember={group.isMember}
						posts={group.posts}
					/>
				</div>

				<div className="space-y-6">
					<ActionButtons group={group} groupId={groupId} />
					<MemberList members={group.members} />
				</div>
			</div>
		</div>
	);
}
