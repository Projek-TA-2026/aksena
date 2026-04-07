"use client";

import { useMutation } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import {
	cancelOptimisticQuery,
	getOptimisticSnapshot,
	invalidateOptimisticQuery,
	restoreOptimisticSnapshot,
	updateOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import type { GroupData } from "./group-content.types";
import { getReadingGroupQueryKey } from "./group-content.utils";

interface ActionButtonsProps {
	group: GroupData;
	groupId: string;
}

export function ActionButtons({ group, groupId }: ActionButtonsProps) {
	const { data: session } = authClient.useSession();
	const queryKey = getReadingGroupQueryKey(groupId);
	const [showProgressInput, setShowProgressInput] = useState(false);
	const [progressValue, setProgressValue] = useState(group.currentUserProgress);

	const joinMutation = useMutation(
		orpc.community.joinGroup.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(queryKey);
				const previousData = getOptimisticSnapshot<GroupData>(queryKey);

				if (previousData && session?.user) {
					updateOptimisticData<GroupData>(queryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						const optimisticMember: GroupData["members"][number] = {
							id: `temp-member-${Date.now()}`,
							progressPercent: 0,
							user: {
								id: session.user.id,
								name: session.user.name ?? null,
								image: session.user.image ?? null,
							},
							userId: session.user.id,
							groupId,
							joinedAt: new Date(),
						};
						const newMembersCount = currentData._count.members + 1;
						const newAverageProgress =
							(currentData.averageProgress * currentData._count.members + 0) /
							newMembersCount;

						return {
							...currentData,
							isMember: true,
							currentUserProgress: 0,
							averageProgress: newAverageProgress,
							members: [...currentData.members, optimisticMember],
							_count: { ...currentData._count, members: newMembersCount },
						};
					});
				}

				return { previousData };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(queryKey, context?.previousData);
			},
			onSettled: () => {
				invalidateOptimisticQuery(queryKey);
			},
		})
	);

	const leaveMutation = useMutation(
		orpc.community.leaveGroup.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(queryKey);
				const previousData = getOptimisticSnapshot<GroupData>(queryKey);

				if (previousData && session?.user) {
					updateOptimisticData<GroupData>(queryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						const newMembers = currentData.members.filter(
							(member) => member.userId !== session.user.id
						);
						const newMembersCount = Math.max(0, currentData._count.members - 1);
						const oldMemberProgress =
							currentData.members.find(
								(member) => member.userId === session.user.id
							)?.progressPercent ?? 0;
						const oldTotalProgress =
							currentData.averageProgress * currentData._count.members;
						const newAverageProgress =
							newMembersCount > 0
								? (oldTotalProgress - oldMemberProgress) / newMembersCount
								: 0;

						return {
							...currentData,
							isMember: false,
							currentUserProgress: 0,
							averageProgress: newAverageProgress,
							members: newMembers,
							_count: { ...currentData._count, members: newMembersCount },
						};
					});
				}

				return { previousData };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(queryKey, context?.previousData);
			},
			onSettled: () => {
				invalidateOptimisticQuery(queryKey);
			},
		})
	);

	const updateProgressMutation = useMutation(
		orpc.community.updateGroupProgress.mutationOptions({
			onMutate: async (variables) => {
				await cancelOptimisticQuery(queryKey);
				const previousData = getOptimisticSnapshot<GroupData>(queryKey);

				if (previousData && session?.user) {
					updateOptimisticData<GroupData>(queryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						const oldProgress = currentData.currentUserProgress;
						const newProgress = variables.progressPercent;
						const newMembers = currentData.members.map((member) =>
							member.userId === session.user.id
								? { ...member, progressPercent: newProgress }
								: member
						);
						const oldTotalProgress =
							currentData.averageProgress * currentData._count.members;
						const newAverageProgress =
							(oldTotalProgress - oldProgress + newProgress) /
							currentData._count.members;

						return {
							...currentData,
							currentUserProgress: newProgress,
							averageProgress: newAverageProgress,
							members: newMembers,
						};
					});
				}

				setShowProgressInput(false);
				return { previousData };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(queryKey, context?.previousData);
			},
			onSettled: () => {
				invalidateOptimisticQuery(queryKey);
			},
		})
	);

	const handleUpdateProgress = () => {
		updateProgressMutation.mutate({
			groupId,
			progressPercent: progressValue,
		});
	};

	if (!group.isMember) {
		if (group.status === "ACTIVE") {
			return (
				<Button
					className="w-full"
					disabled={joinMutation.isPending}
					onClick={() => joinMutation.mutate({ groupId })}
				>
					<Plus className="mr-2 h-4 w-4" />
					{joinMutation.isPending ? "Bergabung..." : "Bergabung ke Grup"}
				</Button>
			);
		}

		return (
			<p className="text-center text-muted-foreground text-sm">
				Grup ini tidak lagi menerima anggota baru
			</p>
		);
	}

	return (
		<div className="space-y-4">
			{showProgressInput ? (
				<div className="space-y-3">
					<div className="flex items-center gap-3">
						<span className="shrink-0 text-muted-foreground text-sm">
							Progress:
						</span>
						<input
							className="flex-1"
							max={100}
							min={0}
							onChange={(event) => setProgressValue(Number(event.target.value))}
							type="range"
							value={progressValue}
						/>
						<span className="w-12 text-right font-medium text-sm">
							{Math.round(progressValue)}%
						</span>
					</div>
					<div className="flex gap-2">
						<Button
							className="flex-1"
							disabled={updateProgressMutation.isPending}
							onClick={handleUpdateProgress}
							size="sm"
						>
							{updateProgressMutation.isPending ? "Menyimpan..." : "Simpan"}
						</Button>
						<Button
							onClick={() => setShowProgressInput(false)}
							size="sm"
							variant="outline"
						>
							Batal
						</Button>
					</div>
				</div>
			) : (
				<div className="flex gap-2">
					<Button
						className="flex-1"
						onClick={() => setShowProgressInput(true)}
						size="sm"
						variant="outline"
					>
						Update Progress ({Math.round(group.currentUserProgress)}%)
					</Button>
					<Button
						className="flex-1"
						disabled={leaveMutation.isPending}
						onClick={() => leaveMutation.mutate({ groupId })}
						size="sm"
						variant="destructive"
					>
						{leaveMutation.isPending ? "Keluar..." : "Keluar Grup"}
					</Button>
				</div>
			)}

			<Card className="border-border/40 bg-muted/30">
				<CardContent className="p-4">
					<div className="flex items-center justify-between">
						<span className="text-muted-foreground text-sm">Progress Kamu</span>
						<span className="font-bold">
							{Math.round(group.currentUserProgress)}%
						</span>
					</div>
					<Progress className="mt-2 h-2" value={group.currentUserProgress} />
				</CardContent>
			</Card>
		</div>
	);
}
