"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
	CheckCircle2,
	Coins,
	Loader2,
	Rocket,
	Search,
	Target,
	Zap,
} from "lucide-react";
import { useMemo, useState } from "react";

import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { client, orpc } from "@/utils/orpc";

type MissionCategory =
	| "ONBOARDING"
	| "READING"
	| "SOCIAL"
	| "EXPLORATION"
	| "COLLECTION";

type MissionType = "ONE_TIME" | "DAILY" | "WEEKLY";

interface Mission {
	id: string;
	slug: string;
	name: string;
	description: string;
	category: MissionCategory;
	type: MissionType;
	requiredLevel: number;
	maxLevel: number;
	xpReward: number;
	pointReward: number;
	criteria: unknown;
	sortOrder: number;
	isActive: boolean;
}

interface UserMission {
	id: string;
	userId: string;
	missionId: string;
	status: string;
	progress: number;
	progressTarget: number;
	startedAt: string | null;
	completedAt: string | null;
	xpAwarded: number;
}

type ActiveMission = Mission & { userMission: UserMission };
type CompletedMission = Mission & { userMission: UserMission };

interface MissionsResponse {
	active: ActiveMission[];
	available: Mission[];
	completed: CompletedMission[];
}

const CATEGORY_COLORS: Record<MissionCategory, string> = {
	ONBOARDING: "bg-blue-500",
	READING: "bg-emerald-500",
	SOCIAL: "bg-violet-500",
	EXPLORATION: "bg-amber-500",
	COLLECTION: "bg-rose-500",
} as const;

type FilterTab = "all" | "active" | "available" | "completed";

const FILTER_TABS: { label: string; value: FilterTab }[] = [
	{ label: "All", value: "all" },
	{ label: "Active", value: "active" },
	{ label: "Available", value: "available" },
	{ label: "Completed", value: "completed" },
];

function formatCompletedDate(dateStr: string | null): string {
	if (!dateStr) {
		return "";
	}
	return new Date(dateStr).toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
}

function MissionCardSkeleton({ index }: { index: number }) {
	return (
		<Card
			className="overflow-hidden rounded-xl border-2 border-border"
			style={{
				animation: "lego-pop 0.4s ease-out both",
				animationDelay: `${index * 60}ms`,
			}}
		>
			<CardContent className="flex gap-0 p-0">
				<div className="w-1.5 shrink-0 rounded-l-xl bg-muted" />
				<div className="flex flex-1 flex-col gap-3 p-4">
					<div className="flex items-start justify-between gap-2">
						<div className="space-y-2">
							<Skeleton className="h-4 w-32" />
							<Skeleton className="h-3 w-48" />
						</div>
						<Skeleton className="h-5 w-12 rounded-full" />
					</div>
					<div className="flex items-center gap-3">
						<Skeleton className="h-4 w-16" />
						<Skeleton className="h-4 w-16" />
					</div>
					<Skeleton className="h-7 w-28" />
				</div>
			</CardContent>
		</Card>
	);
}

export function MissionsContent() {
	const [activeFilter, setActiveFilter] = useState<FilterTab>("all");

	const { data: missions, isLoading } = useQuery(
		orpc.mission.getAvailableMissions.queryOptions({
			staleTime: 30 * 1000,
		})
	);

	const startMutation = useMutation({
		mutationFn: (missionId: string) =>
			client.mission.startMission({ missionId }),
		onSuccess: () => {
			invalidateOptimisticQuery(
				orpc.mission.getAvailableMissions.queryOptions().queryKey
			);
		},
	});

	const data = missions as MissionsResponse | undefined;

	const totalActive = data?.active.length ?? 0;
	const totalCompleted = data?.completed.length ?? 0;
	const totalXpEarned = useMemo(() => {
		if (!data?.completed) {
			return 0;
		}
		let total = 0;
		for (const m of data.completed) {
			total += m.userMission.xpAwarded;
		}
		return total;
	}, [data?.completed]);

	const filteredMissions = useMemo(() => {
		if (!data) {
			return [];
		}

		const activeMissions: Array<{
			mission: Mission;
			userMission: UserMission | null;
			status: "active" | "available" | "completed";
		}> = data.active.map((m) => ({
			mission: m,
			userMission: m.userMission,
			status: "active" as const,
		}));

		const availableMissions = data.available.map((m) => ({
			mission: m,
			userMission: null,
			status: "available" as const,
		}));

		const completedMissions = data.completed.map((m) => ({
			mission: m,
			userMission: m.userMission,
			status: "completed" as const,
		}));

		switch (activeFilter) {
			case "active": {
				return activeMissions;
			}
			case "available": {
				return availableMissions;
			}
			case "completed": {
				return completedMissions;
			}
			default: {
				return [...activeMissions, ...availableMissions, ...completedMissions];
			}
		}
	}, [data, activeFilter]);

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				{/* Header */}
				<header className="sticky top-0 z-10 border-border/40 border-b-2 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
					<div className="container mx-auto px-6 py-4">
						<div className="flex items-center gap-3">
							<Target className="h-6 w-6 text-primary" />
							<div>
								<h1 className="font-black text-2xl tracking-tight">Missions</h1>
								<p className="text-muted-foreground text-sm">
									Complete missions to earn XP and level up!
								</p>
							</div>
						</div>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto space-y-6 p-6">
						{/* Stats row */}
						<div
							className="grid gap-4 sm:grid-cols-3"
							style={{ animation: "lego-pop 0.5s ease-out both" }}
						>
							<Card className="overflow-hidden rounded-xl border-2 border-border">
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-primary bg-primary/20">
										<Rocket className="h-6 w-6 text-primary" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											Active Missions
										</p>
										<p className="font-bold text-2xl">{totalActive}</p>
									</div>
								</CardContent>
							</Card>

							<Card className="overflow-hidden rounded-xl border-2 border-border">
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-emerald-500 bg-emerald-500/20">
										<CheckCircle2 className="h-6 w-6 text-emerald-500" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Completed</p>
										<p className="font-bold text-2xl">{totalCompleted}</p>
									</div>
								</CardContent>
							</Card>

							<Card className="overflow-hidden rounded-xl border-2 border-border">
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-amber-500 bg-amber-500/20">
										<Zap className="h-6 w-6 text-amber-500" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											Total XP Earned
										</p>
										<p className="font-bold text-2xl">{totalXpEarned}</p>
									</div>
								</CardContent>
							</Card>
						</div>

						{/* Filter tabs */}
						<div
							className="scrollbar-none flex gap-2 overflow-x-auto pb-2"
							style={{
								animation: "lego-pop 0.5s ease-out 0.1s both",
							}}
						>
							{FILTER_TABS.map((tab, i) => (
								<Button
									className={cn(
										"rounded-lg border-2 font-extrabold",
										activeFilter === tab.value
											? "border-primary bg-primary shadow-sm hover:bg-primary/90"
											: "border-border"
									)}
									key={tab.value}
									onClick={() => setActiveFilter(tab.value)}
									size="lg"
									style={{
										animation: "lego-pop 0.3s ease-out both",
										animationDelay: `${i * 40 + 150}ms`,
									}}
									variant={activeFilter === tab.value ? "default" : "outline"}
								>
									{tab.label}
								</Button>
							))}
						</div>

						{/* Mission cards grid */}
						{isLoading && (
							<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
								{Array.from({ length: 6 }).map((_, i) => (
									<MissionCardSkeleton
										index={i}
										key={`skeleton-${i.toString()}`}
									/>
								))}
							</div>
						)}

						{!isLoading && filteredMissions.length === 0 && (
							<div
								className="flex flex-col items-center justify-center py-16 text-center"
								style={{ animation: "lego-pop 0.5s ease-out both" }}
							>
								<Search className="h-16 w-16 text-muted-foreground/50" />
								<h2 className="mt-4 font-semibold text-lg">
									No {activeFilter === "all" ? "" : activeFilter} missions
								</h2>
								<p className="mt-2 text-muted-foreground text-sm">
									{activeFilter === "active" &&
										"You don't have any active missions right now."}
									{activeFilter === "available" &&
										"No new missions available at the moment."}
									{activeFilter === "completed" &&
										"You haven't completed any missions yet."}
									{activeFilter === "all" &&
										"No missions found. Check back later!"}
								</p>
							</div>
						)}

						{!isLoading && filteredMissions.length > 0 && (
							<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
								{filteredMissions.map((item, i) => {
									const { mission, userMission, status } = item;
									const progressPercent =
										userMission && userMission.progressTarget > 0
											? Math.min(
													100,
													Math.round(
														(userMission.progress /
															userMission.progressTarget) *
															100
													)
												)
											: 0;

									return (
										<Card
											className="overflow-hidden rounded-xl border-2 border-border transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
											key={mission.id}
											style={{
												animation: "lego-pop 0.4s ease-out both",
												animationDelay: `${i * 60}ms`,
											}}
										>
											<CardContent className="flex gap-0 p-0">
												{/* Left color bar */}
												<div
													className={cn(
														"w-1.5 shrink-0 rounded-l-xl",
														CATEGORY_COLORS[mission.category]
													)}
												/>

												<div className="flex flex-1 flex-col gap-3 p-4">
													{/* Top row: name + badges */}
													<div className="flex items-start justify-between gap-2">
														<div className="min-w-0 flex-1">
															<h3 className="font-extrabold text-sm leading-tight">
																{mission.name}
															</h3>
															<p className="mt-0.5 text-muted-foreground text-xs leading-relaxed">
																{mission.description}
															</p>
														</div>
														<div className="flex shrink-0 items-center gap-1.5">
															{mission.type === "DAILY" && (
																<Badge className="bg-amber-500/20 text-amber-600 dark:text-amber-400">
																	Daily
																</Badge>
															)}
															{mission.type === "WEEKLY" && (
																<Badge className="bg-blue-500/20 text-blue-600 dark:text-blue-400">
																	Weekly
																</Badge>
															)}
															<Badge variant="outline">
																Lv.{mission.requiredLevel}
															</Badge>
														</div>
													</div>

													{/* Rewards row */}
													<div className="flex items-center gap-3 text-xs">
														<span className="flex items-center gap-1 font-bold text-primary">
															<Zap className="h-3.5 w-3.5" />
															{mission.xpReward} XP
														</span>
														{mission.pointReward > 0 && (
															<span className="flex items-center gap-1 font-bold text-amber-500">
																<Coins className="h-3.5 w-3.5" />
																{mission.pointReward}
															</span>
														)}
													</div>

													{/* Progress bar for active missions */}
													{status === "active" && userMission && (
														<div className="space-y-1.5">
															<div className="relative h-3 overflow-hidden rounded-md border-2 border-border bg-muted">
																<div
																	className="h-full rounded-sm bg-gradient-to-r from-primary to-accent transition-all duration-300"
																	style={{
																		width: `${progressPercent}%`,
																	}}
																/>
																{/* Segment notches for LEGO feel */}
																<div className="pointer-events-none absolute inset-0 flex">
																	{Array.from({ length: 5 }).map((_, si) => (
																		<div
																			className="flex-1 border-foreground/[0.06] border-r last:border-r-0"
																			key={`seg-${mission.id}-${si.toString()}`}
																		/>
																	))}
																</div>
															</div>
															<div className="flex items-center justify-between text-xs">
																<span className="font-semibold text-muted-foreground">
																	{userMission.progress}/
																	{userMission.progressTarget}
																</span>
																<span className="font-bold text-primary">
																	{progressPercent}%
																</span>
															</div>
														</div>
													)}

													{/* Status / Action area */}
													{status === "available" && (
														<Button
															className="rounded-lg border-2 border-primary font-extrabold"
															disabled={startMutation.isPending}
															onClick={() => startMutation.mutate(mission.id)}
															size="sm"
															variant="default"
														>
															{startMutation.isPending &&
															startMutation.variables === mission.id ? (
																<Loader2 className="h-3.5 w-3.5 animate-spin" />
															) : (
																<Rocket className="h-3.5 w-3.5" />
															)}
															Start Mission
														</Button>
													)}

													{status === "active" && (
														<div className="flex items-center gap-1.5">
															<div className="h-2 w-2 animate-pulse rounded-full bg-primary" />
															<span className="font-bold text-primary text-xs">
																In Progress
															</span>
														</div>
													)}

													{status === "completed" && userMission && (
														<div className="flex items-center gap-1.5">
															<CheckCircle2 className="h-4 w-4 text-emerald-500" />
															<span className="font-bold text-emerald-500 text-xs">
																Completed
															</span>
															{userMission.completedAt && (
																<span className="text-muted-foreground text-xs">
																	&middot;{" "}
																	{formatCompletedDate(userMission.completedAt)}
																</span>
															)}
														</div>
													)}
												</div>
											</CardContent>
										</Card>
									);
								})}
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
