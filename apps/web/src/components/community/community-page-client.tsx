"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, Search, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { ActivityFeed } from "@/components/community/activity-feed";
import { CommunityHotspots } from "@/components/community/community-hotspots";
import { DiscussionForums } from "@/components/community/discussion-forums";
import { MeetingSchedules } from "@/components/community/meeting-schedules";
import { ReadingGroups } from "@/components/community/reading-groups";
import { TopReaders } from "@/components/community/top-readers";
import { RightSidebar } from "@/components/right-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

// --- Decorative LEGO Components ---
function LegoStudStrip({
	count = 6,
	className,
}: {
	count?: number;
	className?: string;
}) {
	return (
		<div className={cn("flex items-center gap-2", className)}>
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2.5 w-2.5 rounded-full bg-foreground/[0.06]"
					key={`stud-${i.toString()}`}
					style={{
						animation: "stud-pulse 3s ease-in-out infinite",
						animationDelay: `${i * 200}ms`,
					}}
				/>
			))}
		</div>
	);
}

export function CommunityPageClient() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const searchQuery = searchParams.get("q") ?? "";
	const normalizedQuery = searchQuery.trim().toLowerCase();

	const { data: readingGroups } = useQuery(
		orpc.community.getReadingGroups.queryOptions({ input: {} })
	);
	const { data: activityFeed } = useQuery(
		orpc.community.getActivityFeed.queryOptions({ input: {} })
	);
	const { data: discussions } = useQuery(
		orpc.community.getDiscussionForums.queryOptions({ input: {} })
	);
	const { data: leaderboard } = useQuery(
		orpc.user.getLeaderboard.queryOptions({ input: { limit: 4 } })
	);

	const updateSearchQuery = useCallback(
		(nextValue: string) => {
			const params = new URLSearchParams(searchParams.toString());
			const trimmedValue = nextValue.trim();

			if (trimmedValue.length > 0) {
				params.set("q", nextValue);
			} else {
				params.delete("q");
			}

			const queryString = params.toString();
			const url = queryString ? `${pathname}?${queryString}` : pathname;
			window.history.replaceState(null, "", url);
		},
		[pathname, searchParams]
	);

	const filteredReadingGroups = useMemo(() => {
		if (!(readingGroups && normalizedQuery)) {
			return readingGroups;
		}

		return readingGroups.filter((group) => {
			return [
				group.name,
				group.description,
				group.book.title,
				...group.book.authors,
			].some((value) => {
				return value?.toLowerCase().includes(normalizedQuery);
			});
		});
	}, [readingGroups, normalizedQuery]);

	const filteredActivityFeed = useMemo(() => {
		if (!(activityFeed && normalizedQuery)) {
			return activityFeed;
		}

		return activityFeed.filter((activity) => {
			const searchableValues = [activity.user.name, activity.type];

			if ("book" in activity) {
				searchableValues.push(activity.book.title);
			}

			if ("achievement" in activity) {
				searchableValues.push(
					activity.achievement.name,
					activity.achievement.description
				);
			}

			return searchableValues.some((value) => {
				return value?.toLowerCase().includes(normalizedQuery);
			});
		});
	}, [activityFeed, normalizedQuery]);

	const filteredDiscussions = useMemo(() => {
		if (!(discussions && normalizedQuery)) {
			return discussions;
		}

		return discussions.filter((discussion) => {
			return [discussion.title, discussion.author.name].some((value) => {
				return value?.toLowerCase().includes(normalizedQuery);
			});
		});
	}, [discussions, normalizedQuery]);

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				{/* Header — LEGO baseplate style */}
				<header className="relative z-20 border-border border-b-2 bg-card">
					<div className="container mx-auto flex items-center justify-between px-6 py-3">
						<div className="relative mr-4 w-full max-w-md flex-1 md:w-96 md:flex-none">
							<Search className="absolute inset-y-1.5 left-2.5 h-4 w-4 text-muted-foreground" />
							<Input
								className="rounded-lg border-2 border-border bg-muted/50 pl-9 font-medium"
								onChange={(event) => updateSearchQuery(event.target.value)}
								placeholder="Find clubs, friends, or discussions..."
								value={searchQuery}
							/>
						</div>
						<Button
							className="relative shrink-0 rounded-lg border-2 border-border"
							onClick={() => router.push("/notifications")}
							size="icon-xl"
							variant="ghost"
						>
							<Bell />
							<span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-card bg-destructive" />
						</Button>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto space-y-8 p-6 pb-20">
						{/* Hero Section */}
						<div
							className="relative overflow-hidden rounded-2xl border-2 border-border bg-card p-6 shadow-md"
							style={{ animation: "lego-pop 0.5s ease-out both" }}
						>
							<LegoStudStrip
								className="absolute top-3 left-3 opacity-60"
								count={4}
							/>
							<LegoStudStrip
								className="absolute right-3 bottom-3 opacity-60"
								count={4}
							/>

							<div className="relative flex flex-col gap-3">
								<div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
									<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary shadow-sm">
										<Users className="h-7 w-7" />
									</div>
									<div>
										<h1 className="font-black text-3xl leading-tight tracking-tight">
											Community Base
										</h1>
										<p className="mt-1 font-medium text-muted-foreground text-sm">
											Connect with fellow builders and bookworms.
										</p>
									</div>
								</div>
							</div>
						</div>

						{/* Sections */}
						<div
							style={{
								animation: "brick-stagger 0.5s ease-out 0.15s both",
							}}
						>
							<ReadingGroups groups={filteredReadingGroups} />
						</div>

						<div
							className="grid grid-cols-1 gap-8 lg:grid-cols-12"
							style={{
								animation: "brick-stagger 0.5s ease-out 0.25s both",
							}}
						>
							<div className="lg:col-span-7 xl:col-span-8">
								<ActivityFeed activities={filteredActivityFeed} />
							</div>
							<div className="lg:col-span-5 xl:col-span-4">
								<DiscussionForums discussions={filteredDiscussions} />
							</div>
						</div>
					</div>
				</div>
			</div>

			<RightSidebar>
				<TopReaders readers={leaderboard ?? []} />
				<MeetingSchedules groups={readingGroups ?? []} />
				<CommunityHotspots />
			</RightSidebar>
		</div>
	);
}
