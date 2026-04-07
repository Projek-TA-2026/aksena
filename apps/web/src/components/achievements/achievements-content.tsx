"use client";

import { useQuery } from "@tanstack/react-query";
import { Flame, Shield, Trophy } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { orpc } from "@/utils/orpc";
import {
	type Achievement,
	type AchievementCategory,
	CATEGORY_ORDER,
	type UserAchievement,
} from "./achievements-shared";
import { CategorySection } from "./category-section";

export function AchievementsContent() {
	const { data: achievements } = useQuery(
		orpc.user.getAchievements.queryOptions()
	);
	const { data: user } = useQuery(orpc.user.me.queryOptions());

	const earnedMap = new Map<string, UserAchievement>();
	for (const ea of achievements?.earned ?? []) {
		earnedMap.set(ea.achievementId, ea as UserAchievement);
	}

	const allAchievements: Achievement[] = [
		...(achievements?.earned.map((ea) => {
			return ea.achievement;
		}) ?? []),
		...(achievements?.locked ?? []),
	];

	const achievementsByCategory = new Map<AchievementCategory, Achievement[]>();
	for (const achievement of allAchievements) {
		const list = achievementsByCategory.get(achievement.category) ?? [];
		list.push(achievement as Achievement);
		achievementsByCategory.set(achievement.category, list);
	}

	const totalPoints = user?.points?.totalEarned ?? 0;
	const earnedCount = achievements?.earned.length ?? 0;
	const totalCount = allAchievements.length;
	const level = user?.points?.level ?? 1;

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				<header className="sticky top-0 z-10 border-border/40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
					<div className="container mx-auto px-6 py-4">
						<div className="flex items-center gap-3">
							<Shield className="h-6 w-6 text-primary" />
							<h1 className="font-bold text-2xl tracking-tight">
								Achievements
							</h1>
						</div>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto space-y-8 p-6">
						<div className="grid gap-4 sm:grid-cols-3">
							<Card>
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20">
										<Trophy className="h-6 w-6 text-amber-500" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											Total Points
										</p>
										<p className="font-bold text-2xl">{totalPoints}</p>
									</div>
								</CardContent>
							</Card>

							<Card>
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20">
										<Shield className="h-6 w-6 text-primary" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											Achievements Earned
										</p>
										<p className="font-bold text-2xl">
											{earnedCount}
											<span className="font-normal text-base text-muted-foreground">
												{" "}
												/ {totalCount}
											</span>
										</p>
									</div>
								</CardContent>
							</Card>

							<Card>
								<CardContent className="flex items-center gap-4 p-4">
									<div className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/20">
										<Flame className="h-6 w-6 text-cyan-500" />
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											Current Level
										</p>
										<p className="font-bold text-2xl">{level}</p>
									</div>
								</CardContent>
							</Card>
						</div>

						<div className="space-y-8">
							{CATEGORY_ORDER.map((category) => (
								<CategorySection
									achievements={achievementsByCategory.get(category) ?? []}
									category={category}
									earnedMap={earnedMap}
									key={category}
								/>
							))}
						</div>

						{allAchievements.length === 0 && (
							<div className="flex flex-col items-center justify-center py-16 text-center">
								<Trophy className="h-16 w-16 text-muted-foreground/50" />
								<h2 className="mt-4 font-semibold text-lg">
									No Achievements Yet
								</h2>
								<p className="mt-2 text-muted-foreground text-sm">
									Start reading to unlock your first achievement!
								</p>
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
