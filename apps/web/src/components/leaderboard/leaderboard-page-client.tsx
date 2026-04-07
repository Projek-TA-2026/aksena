"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ArrowRightLeft,
	BookOpen,
	Star,
	TrendingUp,
	Trophy,
	Zap,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { LeaderboardCard } from "@/components/leaderboard/leaderboard-card";
import { PersonalStats } from "@/components/leaderboard/personal-stats";
import { RightSidebar } from "@/components/right-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { orpc } from "@/utils/orpc";

const TIME_RANGES = [
	{ value: "week", label: "This Week" },
	{ value: "month", label: "This Month" },
	{ value: "year", label: "This Year" },
	{ value: "all", label: "All Time" },
] as const;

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

export function LeaderboardPageClient() {
	const session = authClient.useSession();
	const [timeRange, setTimeRange] = useState<"week" | "month" | "year" | "all">(
		"all"
	);
	const [activeTab, setActiveTab] = useState("topTraders");

	const { data: topTraders } = useQuery(
		orpc.leaderboard.topTraders.queryOptions({
			input: { range: timeRange, limit: 10 },
		})
	);

	const { data: topRated } = useQuery(
		orpc.leaderboard.topRated.queryOptions({
			input: { minExchanges: 3, limit: 10 },
		})
	);

	const { data: mostActive } = useQuery(
		orpc.leaderboard.mostActive.queryOptions({
			input: { range: timeRange, limit: 10 },
		})
	);

	const { data: trendingBooks } = useQuery(
		orpc.leaderboard.trendingBooks.queryOptions({
			input: { range: timeRange, limit: 10 },
		})
	);

	const { data: personalRank } = useQuery(
		orpc.leaderboard.personalRank.queryOptions()
	);

	const isLoggedIn = !!session.data?.user;

	return (
		<ProtectedRoute>
			<div className="flex h-full w-full">
				<div className="flex flex-1 flex-col overflow-hidden">
					<header className="relative z-20 border-border border-b-2 bg-card">
						<div className="container mx-auto flex items-center justify-between px-6 py-3">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-yellow-500/30 bg-yellow-500/10 text-yellow-600 shadow-sm">
									<Trophy className="h-5 w-5" />
								</div>
								<div>
									<h1 className="font-black text-xl leading-tight tracking-tight">
										Leaderboard
									</h1>
									<p className="font-medium text-muted-foreground text-xs">
										Top traders, ratings & trending books
									</p>
								</div>
							</div>
							<div className="flex items-center gap-2">
								{TIME_RANGES.map((range) => (
									<Button
										className={cn(
											"rounded-lg border-2 border-border font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]",
											timeRange === range.value &&
												"border-primary bg-primary text-primary-foreground"
										)}
										key={range.value}
										onClick={() => setTimeRange(range.value)}
										size="sm"
										variant={timeRange === range.value ? "default" : "outline"}
									>
										{range.label}
									</Button>
								))}
							</div>
						</div>
					</header>

					<div className="flex-1 overflow-y-auto">
						<div className="container mx-auto space-y-6 p-6 pb-20">
							{isLoggedIn && personalRank && (
								<PersonalStats rank={personalRank} />
							)}

							<div
								className="relative overflow-hidden rounded-2xl border-2 border-border bg-card shadow-md"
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

								<Tabs
									className="relative z-10"
									onValueChange={setActiveTab}
									value={activeTab}
								>
									<div className="border-border border-b px-4 pt-4">
										<TabsList>
											<TabsTrigger className="gap-1.5" value="topTraders">
												<ArrowRightLeft className="h-3.5 w-3.5" />
												Top Traders
											</TabsTrigger>
											<TabsTrigger className="gap-1.5" value="topRated">
												<Star className="h-3.5 w-3.5" />
												Top Rated
											</TabsTrigger>
											<TabsTrigger className="gap-1.5" value="mostActive">
												<Zap className="h-3.5 w-3.5" />
												Most Active
											</TabsTrigger>
											<TabsTrigger className="gap-1.5" value="trendingBooks">
												<TrendingUp className="h-3.5 w-3.5" />
												Trending Books
											</TabsTrigger>
										</TabsList>
									</div>

									<TabsContent className="p-4" value="topTraders">
										<div className="space-y-3">
											{topTraders?.map((entry) => (
												<LeaderboardCard
													key={entry.user?.id ?? entry.rank}
													rank={entry.rank}
													subtitle={`${entry.totalExchanges} exchanges`}
													user={entry.user}
												>
													<div className="flex items-center gap-3">
														<Badge
															className="gap-1 rounded-md border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
															variant="secondary"
														>
															<ArrowRightLeft className="h-3 w-3" />
															{entry.completedExchanges} completed
														</Badge>
														{entry.pointsEarned > 0 && (
															<Badge
																className="gap-1 rounded-md font-bold"
																variant="outline"
															>
																<Zap className="h-3 w-3" />
																{entry.pointsEarned} pts
															</Badge>
														)}
													</div>
												</LeaderboardCard>
											))}
											{(!topTraders || topTraders.length === 0) && (
												<div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
													<Trophy className="mb-3 h-12 w-12 opacity-20" />
													<p className="font-medium">No traders yet</p>
												</div>
											)}
										</div>
									</TabsContent>

									<TabsContent className="p-4" value="topRated">
										<div className="space-y-3">
											{topRated?.map((entry) => (
												<LeaderboardCard
													key={entry.user?.id ?? entry.rank}
													rank={entry.rank}
													subtitle={`${entry.averageRating} avg rating`}
													user={entry.user}
												>
													<div className="flex items-center gap-3">
														<div className="flex items-center gap-1">
															{Array.from({ length: 5 }).map((_, i) => {
																const filled =
																	i < Math.floor(entry.averageRating);
																const half = !filled && i < entry.averageRating;
																return (
																	<Star
																		className={cn(
																			"h-3.5 w-3.5",
																			filled &&
																				"fill-yellow-500 text-yellow-500",
																			half &&
																				"fill-yellow-500/50 text-yellow-500",
																			!(filled || half) &&
																				"text-muted-foreground/30"
																		)}
																		key={`star-${i.toString()}`}
																	/>
																);
															})}
														</div>
														<span className="font-semibold text-muted-foreground text-xs">
															({entry.totalRatings} ratings)
														</span>
													</div>
												</LeaderboardCard>
											))}
											{(!topRated || topRated.length === 0) && (
												<div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
													<Star className="mb-3 h-12 w-12 opacity-20" />
													<p className="font-medium">No ratings yet</p>
												</div>
											)}
										</div>
									</TabsContent>

									<TabsContent className="p-4" value="mostActive">
										<div className="space-y-3">
											{mostActive?.map((entry) => (
												<LeaderboardCard
													key={entry.user?.id ?? entry.rank}
													rank={entry.rank}
													subtitle={`${entry.totalActivity} total activity`}
													user={entry.user}
												>
													<div className="flex items-center gap-2">
														<Badge
															className="gap-1 rounded-md border-2 border-border font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
															variant="secondary"
														>
															{entry.created} posted
														</Badge>
														<Badge
															className="gap-1 rounded-md border-2 border-border font-bold text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
															variant="outline"
														>
															{entry.requested} requests
														</Badge>
														<Badge
															className="gap-1 rounded-md font-bold text-xs"
															variant="outline"
														>
															{entry.completed} done
														</Badge>
													</div>
												</LeaderboardCard>
											))}
											{(!mostActive || mostActive.length === 0) && (
												<div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
													<Zap className="mb-3 h-12 w-12 opacity-20" />
													<p className="font-medium">No activity yet</p>
												</div>
											)}
										</div>
									</TabsContent>

									<TabsContent className="p-4" value="trendingBooks">
										<div className="space-y-3">
											{trendingBooks?.map((entry) => (
												<div
													className="flex items-center gap-4 rounded-xl border-2 border-border bg-card p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] transition-all hover:-translate-y-0.5 hover:shadow-[1px_1px_0px_0px_rgba(0,0,0,0.15)]"
													key={entry.title}
												>
													<div
														className={cn(
															"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-black text-lg",
															entry.rank === 1 &&
																"border-2 border-yellow-500/30 bg-yellow-500/20 text-yellow-600",
															entry.rank === 2 &&
																"border-2 border-gray-400/30 bg-gray-400/20 text-gray-500",
															entry.rank === 3 &&
																"border-2 border-amber-600/30 bg-amber-600/20 text-amber-700",
															entry.rank > 3 &&
																"border-2 border-border bg-muted text-muted-foreground"
														)}
													>
														{entry.rank}
													</div>
													{entry.book?.coverUrl ? (
														<Image
															alt={entry.title}
															className="h-14 w-10 shrink-0 rounded-md border border-border object-cover"
															height={56}
															src={entry.book.coverUrl}
															width={40}
														/>
													) : (
														<div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md bg-muted">
															<BookOpen className="h-5 w-5 text-muted-foreground" />
														</div>
													)}
													<div className="min-w-0 flex-1">
														<p className="truncate font-bold text-sm">
															{entry.title}
														</p>
														<p className="truncate text-muted-foreground text-xs">
															{entry.book?.authors?.join(", ") ??
																"Unknown Author"}
														</p>
													</div>
													<Badge
														className="gap-1 rounded-md border-2 border-border font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]"
														variant="secondary"
													>
														<ArrowRightLeft className="h-3 w-3" />
														{entry.exchangeCount}x
													</Badge>
												</div>
											))}
											{(!trendingBooks || trendingBooks.length === 0) && (
												<div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
													<BookOpen className="mb-3 h-12 w-12 opacity-20" />
													<p className="font-medium">No trending books yet</p>
												</div>
											)}
										</div>
									</TabsContent>
								</Tabs>
							</div>
						</div>
					</div>
				</div>

				<RightSidebar>
					<div />
				</RightSidebar>
			</div>
		</ProtectedRoute>
	);
}
