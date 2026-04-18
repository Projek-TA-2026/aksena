"use client";

import { useQuery } from "@tanstack/react-query";
import {
	BarChart3,
	BookOpen,
	Star,
	TrendingUp,
	Users,
	Zap,
} from "lucide-react";
import dynamic from "next/dynamic";
import { StatsCard } from "@/components/analytics/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orpc } from "@/utils/orpc";

const ExchangeActivityChart = dynamic(
	() =>
		import("@/components/analytics/exchange-activity-chart").then(
			(m) => m.ExchangeActivityChart
		),
	{ ssr: false, loading: () => <ChartSkeleton /> }
);

const GenreDistributionChart = dynamic(
	() =>
		import("@/components/analytics/genre-distribution-chart").then(
			(m) => m.GenreDistributionChart
		),
	{ ssr: false, loading: () => <ChartSkeleton /> }
);

function ChartSkeleton() {
	return (
		<div className="flex h-[300px] items-center justify-center">
			<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
		</div>
	);
}

const SKELETON_ITEMS = [
	{ key: "sk-1" },
	{ key: "sk-2" },
	{ key: "sk-3" },
	{ key: "sk-4" },
];

function SkeletonGrid() {
	return (
		<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
			{SKELETON_ITEMS.map((item) => (
				<div
					className="h-24 animate-pulse rounded-lg bg-muted"
					key={item.key}
				/>
			))}
		</div>
	);
}

export function AdminAnalyticsClient() {
	const { data: platformStats, isLoading: loadingPlatform } = useQuery(
		orpc.analytics.platformStats.queryOptions()
	);

	const { data: userGrowth } = useQuery(
		orpc.analytics.userGrowth.queryOptions({ input: { months: 6 } })
	);

	const { data: exchangeVolume } = useQuery(
		orpc.analytics.exchangeVolume.queryOptions({ input: { months: 6 } })
	);

	const { data: popularGenres } = useQuery(
		orpc.analytics.popularGenres.queryOptions()
	);

	const { data: topContent } = useQuery(
		orpc.analytics.topContent.queryOptions({ input: { limit: 10 } })
	);

	return (
		<div className="space-y-6 p-6">
			<div className="flex items-center gap-3">
				<BarChart3 className="h-8 w-8 text-primary" />
				<div>
					<h1 className="font-bold text-2xl">Platform Analytics</h1>
					<p className="text-muted-foreground">
						Platform-wide statistics and insights
					</p>
				</div>
			</div>

			<Tabs defaultValue="overview">
				<TabsList>
					<TabsTrigger value="overview">Overview</TabsTrigger>
					<TabsTrigger value="users">Users</TabsTrigger>
					<TabsTrigger value="content">Content</TabsTrigger>
				</TabsList>

				<TabsContent className="space-y-6 pt-4" value="overview">
					{loadingPlatform ? (
						<SkeletonGrid />
					) : (
						<div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
							<StatsCard
								icon={<Users className="h-5 w-5 text-blue-500" />}
								title="Total Users"
								value={platformStats?.totalUsers ?? 0}
							/>
							<StatsCard
								icon={<BookOpen className="h-5 w-5 text-green-500" />}
								title="Total Books"
								value={platformStats?.totalBooks ?? 0}
							/>
							<StatsCard
								icon={<Zap className="h-5 w-5 text-orange-500" />}
								title="Active This Month"
								value={platformStats?.activeUsersThisMonth ?? 0}
							/>
							<StatsCard
								icon={<TrendingUp className="h-5 w-5 text-purple-500" />}
								title="Exchanges"
								value={platformStats?.totalExchanges ?? 0}
							/>
							<StatsCard
								icon={<Star className="h-5 w-5 text-yellow-500" />}
								title="Reviews"
								value={platformStats?.totalReviews ?? 0}
							/>
							<StatsCard
								icon={<BookOpen className="h-5 w-5 text-teal-500" />}
								title="Reading Sessions"
								value={platformStats?.totalReadingSessions ?? 0}
							/>
						</div>
					)}

					<Card className="rounded-2xl border-2">
						<CardHeader>
							<CardTitle className="font-semibold text-lg">
								Exchange Volume
							</CardTitle>
						</CardHeader>
						<CardContent>
							{exchangeVolume ? (
								<ExchangeActivityChart data={exchangeVolume} />
							) : (
								<ChartSkeleton />
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="space-y-6 pt-4" value="users">
					<Card className="rounded-2xl border-2">
						<CardHeader>
							<CardTitle className="font-semibold text-lg">
								User Growth
							</CardTitle>
						</CardHeader>
						<CardContent>
							{userGrowth ? (
								<div className="space-y-4">
									{userGrowth.map((entry) => (
										<div className="flex items-center gap-4" key={entry.month}>
											<span className="w-16 font-medium text-muted-foreground text-sm">
												{entry.month}
											</span>
											<div className="flex-1">
												<div className="h-6 rounded-full bg-muted">
													<div
														className="h-full rounded-full bg-primary transition-all"
														style={{
															width: `${Math.min((entry.users / Math.max(...userGrowth.map((g) => g.users), 1)) * 100, 100)}%`,
														}}
													/>
												</div>
											</div>
											<span className="font-semibold text-sm">
												{entry.users}
											</span>
										</div>
									))}
								</div>
							) : (
								<ChartSkeleton />
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="space-y-6 pt-4" value="content">
					<div className="grid gap-6 lg:grid-cols-2">
						<Card className="rounded-2xl border-2">
							<CardHeader>
								<CardTitle className="font-semibold text-lg">
									Popular Genres
								</CardTitle>
							</CardHeader>
							<CardContent>
								{popularGenres ? (
									<GenreDistributionChart
										data={popularGenres.map((g) => ({
											name: g.name,
											value: g.count,
										}))}
									/>
								) : (
									<ChartSkeleton />
								)}
							</CardContent>
						</Card>

						<Card className="rounded-2xl border-2">
							<CardHeader>
								<CardTitle className="font-semibold text-lg">
									Top Books
								</CardTitle>
							</CardHeader>
							<CardContent>
								{topContent ? (
									<div className="space-y-3">
										{topContent.topBooks.slice(0, 5).map((book) => (
											<div className="flex items-center gap-3" key={book.id}>
												<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-bold text-primary text-sm">
													{book.ratingCount}
												</div>
												<div className="min-w-0">
													<p className="truncate font-medium text-sm">
														{book.title}
													</p>
													<p className="truncate text-muted-foreground text-xs">
														{book.authors.join(", ")}
													</p>
												</div>
												{book.averageRating !== null && (
													<div className="flex shrink-0 items-center gap-1">
														<Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
														<span className="font-medium text-xs">
															{book.averageRating?.toFixed(1)}
														</span>
													</div>
												)}
											</div>
										))}
									</div>
								) : (
									<div className="space-y-3">
										{SKELETON_ITEMS.slice(0, 5).map((item) => (
											<div className="flex items-center gap-3" key={item.key}>
												<Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
												<div className="flex-1 space-y-1">
													<Skeleton className="h-4 w-3/4" />
													<Skeleton className="h-3 w-1/2" />
												</div>
											</div>
										))}
									</div>
								)}
							</CardContent>
						</Card>
					</div>

					<Card className="rounded-2xl border-2">
						<CardHeader>
							<CardTitle className="font-semibold text-lg">
								Top Reviewers
							</CardTitle>
						</CardHeader>
						<CardContent>
							{topContent?.topReviewers ? (
								<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
									{topContent.topReviewers.slice(0, 5).map((user) => (
										<div
											className="flex flex-col items-center gap-2 rounded-xl border p-4"
											key={user.id}
										>
											<div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
												{(user.name ?? "U").charAt(0).toUpperCase()}
											</div>
											<p className="truncate font-medium text-sm">
												{user.name}
											</p>
											<p className="text-muted-foreground text-xs">
												{user._count.ratings} reviews
											</p>
										</div>
									))}
								</div>
							) : (
								<SkeletonGrid />
							)}
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>
		</div>
	);
}
