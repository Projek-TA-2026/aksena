"use client";

import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	BookOpen,
	Calendar,
	Check,
	Link as LinkIcon,
	Loader2,
	MapPin,
	UserPlus,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
	cancelOptimisticQuery,
	getOptimisticSnapshot,
	invalidateOptimisticQuery,
	restoreOptimisticSnapshot,
	updateOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Button } from "@/components/ui/button";
import { AchievementBadge } from "@/components/user/achievement-badge";
import { ActivityCard } from "@/components/user/activity-card";
import { ProfileSkeleton } from "@/components/user/profile-skeleton";
import { ReviewCard } from "@/components/user/review-card";
import { StatCard } from "@/components/user/stat-card";
import { orpc } from "@/utils/orpc";

const PROTOCOL_REGEX = /^https?:\/\//;

interface ProfileContentProps {
	userId: string;
}

interface FollowStatusData {
	isFollowing: boolean;
	[key: string]: unknown;
}

interface PublicProfileData {
	followersCount: number;
	[key: string]: unknown;
}

export function ProfileContent({ userId }: ProfileContentProps) {
	const router = useRouter();
	const followStatusQueryKey = orpc.user.getFollowStatus.queryKey({
		input: { userId },
	});
	const profileQueryKey = orpc.user.getPublicProfile.queryKey({
		input: { userId },
	});

	const { data: profile, isLoading: profileLoading } = useQuery(
		orpc.user.getPublicProfile.queryOptions({ input: { userId } })
	);

	const { data: stats } = useQuery(
		orpc.user.getPublicReadingStats.queryOptions({ input: { userId } })
	);

	const { data: achievements } = useQuery(
		orpc.user.getPublicAchievements.queryOptions({ input: { userId } })
	);

	const { data: activity } = useQuery(
		orpc.user.getPublicRecentActivity.queryOptions({ input: { userId } })
	);

	const { data: followStatus } = useQuery(
		orpc.user.getFollowStatus.queryOptions({ input: { userId } })
	);

	const {
		data: reviewsData,
		hasNextPage: hasMoreReviews,
		fetchNextPage: fetchMoreReviews,
		isFetchingNextPage: isFetchingMoreReviews,
	} = useInfiniteQuery(
		orpc.user.getPublicReviews.infiniteOptions({
			input: (cursor: string | undefined) => ({
				userId,
				cursor,
				limit: 12,
			}),
			initialPageParam: undefined as string | undefined,
			getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
		})
	);

	const followMutation = useMutation(
		orpc.user.followUser.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(followStatusQueryKey);
				await cancelOptimisticQuery(profileQueryKey);

				const previousFollowStatus =
					getOptimisticSnapshot<FollowStatusData>(followStatusQueryKey);
				const previousProfile =
					getOptimisticSnapshot<PublicProfileData>(profileQueryKey);

				updateOptimisticData<FollowStatusData>(
					followStatusQueryKey,
					(currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							isFollowing: true,
						};
					}
				);

				updateOptimisticData<PublicProfileData>(
					profileQueryKey,
					(currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							followersCount: currentData.followersCount + 1,
						};
					}
				);

				return { previousFollowStatus, previousProfile };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(
					followStatusQueryKey,
					context?.previousFollowStatus
				);
				restoreOptimisticSnapshot(profileQueryKey, context?.previousProfile);
			},
			onSettled: () => {
				invalidateOptimisticQuery(followStatusQueryKey);
				invalidateOptimisticQuery(profileQueryKey);
			},
		})
	);

	const unfollowMutation = useMutation(
		orpc.user.unfollowUser.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(followStatusQueryKey);
				await cancelOptimisticQuery(profileQueryKey);

				const previousFollowStatus =
					getOptimisticSnapshot<FollowStatusData>(followStatusQueryKey);
				const previousProfile =
					getOptimisticSnapshot<PublicProfileData>(profileQueryKey);

				updateOptimisticData<FollowStatusData>(
					followStatusQueryKey,
					(currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							isFollowing: false,
						};
					}
				);

				updateOptimisticData<PublicProfileData>(
					profileQueryKey,
					(currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							followersCount: Math.max(currentData.followersCount - 1, 0),
						};
					}
				);

				return { previousFollowStatus, previousProfile };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(
					followStatusQueryKey,
					context?.previousFollowStatus
				);
				restoreOptimisticSnapshot(profileQueryKey, context?.previousProfile);
			},
			onSettled: () => {
				invalidateOptimisticQuery(followStatusQueryKey);
				invalidateOptimisticQuery(profileQueryKey);
			},
		})
	);

	if (profileLoading) {
		return <ProfileSkeleton />;
	}

	if (!profile) {
		return (
			<div className="flex h-full w-full items-center justify-center">
				<p className="text-muted-foreground">User not found</p>
			</div>
		);
	}

	const handleFollow = () => {
		if (followStatus?.isFollowing) {
			unfollowMutation.mutate({ userId });
		} else {
			followMutation.mutate({ userId });
		}
	};

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				<header className="sticky top-0 z-10 border-border/40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
					<div className="container mx-auto flex items-center justify-between px-6 py-4">
						<Button onClick={() => router.back()} variant="ghost">
							<ArrowLeft className="mr-2 h-4 w-4" />
							Kembali
						</Button>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto flex flex-col items-center space-y-10 p-8">
						<div className="flex flex-col items-center text-center">
							<div className="relative mb-5">
								<div className="rounded-full shadow-2xl ring-4 ring-background">
									<div className="relative h-32 w-32 overflow-hidden rounded-full bg-muted">
										{profile.image ? (
											<Image
												alt={profile.name}
												className="object-cover"
												fill
												sizes="128px"
												src={profile.image}
											/>
										) : (
											<div className="flex h-full w-full items-center justify-center bg-primary/10">
												<span className="font-bold text-4xl text-primary">
													{profile.name.slice(0, 2).toUpperCase()}
												</span>
											</div>
										)}
									</div>
								</div>
							</div>
							<h1 className="font-bold text-3xl tracking-tight">
								{profile.name}
							</h1>
							<p className="mt-2 flex items-center gap-2 font-medium text-muted-foreground text-sm">
								<Calendar className="h-4 w-4" /> Bergabung sejak{" "}
								{new Date(profile.createdAt).toLocaleDateString("id-ID", {
									month: "short",
									year: "numeric",
								})}
							</p>

							{profile.bio && (
								<p className="mt-4 max-w-lg text-center text-foreground/80 text-sm">
									{profile.bio}
								</p>
							)}

							<div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-muted-foreground text-sm">
								{profile.location && (
									<div className="flex items-center gap-1">
										<MapPin className="h-4 w-4" />
										<span>{profile.location}</span>
									</div>
								)}
								{profile.website && (
									<div className="flex items-center gap-1">
										<LinkIcon className="h-4 w-4" />
										<a
											className="hover:text-primary hover:underline"
											href={profile.website}
											rel="noopener noreferrer"
											target="_blank"
										>
											{profile.website.replace(PROTOCOL_REGEX, "")}
										</a>
									</div>
								)}
							</div>

							<div className="mt-4 flex items-center gap-4">
								<div className="flex items-center gap-1 text-sm">
									<span className="font-bold">{profile.followersCount}</span>
									<span className="text-muted-foreground">pengikut</span>
								</div>
								<div className="flex items-center gap-1 text-sm">
									<span className="font-bold">{profile.followingCount}</span>
									<span className="text-muted-foreground">mengikuti</span>
								</div>
							</div>

							{!followStatus?.isOwnProfile && (
								<div className="mt-4">
									<Button
										disabled={
											followMutation.isPending || unfollowMutation.isPending
										}
										onClick={handleFollow}
										variant={followStatus?.isFollowing ? "outline" : "default"}
									>
										{followStatus?.isFollowing ? (
											<>
												<Check className="mr-2 h-4 w-4" />
												Mengikuti
											</>
										) : (
											<>
												<UserPlus className="mr-2 h-4 w-4" />
												Ikuti
											</>
										)}
									</Button>
								</div>
							)}
						</div>

						{stats && (
							<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
								<StatCard
									icon={BookOpen}
									label="Buku Selesai"
									value={stats.completedBooks}
								/>
								<StatCard
									icon={BookOpen}
									label="Sedang Dibaca"
									value={stats.currentlyReading}
								/>
								<StatCard
									icon={BookOpen}
									label="Ingin Dibaca"
									value={stats.wantToRead}
								/>
							</div>
						)}

						{!stats && profile.showReadingActivity && (
							<div className="flex w-full items-center justify-center py-8">
								<p className="text-muted-foreground text-sm">
									Statistik bacaan bersifat pribadi
								</p>
							</div>
						)}

						{achievements && achievements.length > 0 && (
							<div className="w-full space-y-6">
								<div className="flex items-center justify-between">
									<h2 className="font-bold text-2xl tracking-tight">
										Achievement
									</h2>
								</div>
								<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
									{achievements.map((achievement) => (
										<AchievementBadge
											achievement={achievement}
											key={achievement.achievement.name}
										/>
									))}
								</div>
							</div>
						)}

						{/* Reviews Grid - like TikTok posts */}
						{reviewsData?.pages.some((page) => page.items.length > 0) && (
							<div className="w-full space-y-6">
								<div className="flex items-center justify-between">
									<h2 className="font-bold text-2xl tracking-tight">Ulasan</h2>
									<span className="text-muted-foreground text-sm">
										{reviewsData.pages.reduce(
											(acc, page) => acc + page.items.length,
											0
										)}{" "}
										ulasan
									</span>
								</div>
								<div className="grid grid-cols-3 gap-1 sm:gap-2">
									{reviewsData.pages.flatMap((page) =>
										page.items.map((review) => (
											<ReviewCard key={review.id} review={review} />
										))
									)}
								</div>
								{hasMoreReviews && (
									<div className="flex justify-center">
										<Button
											disabled={isFetchingMoreReviews}
											onClick={() => fetchMoreReviews()}
											variant="outline"
										>
											{isFetchingMoreReviews ? (
												<>
													<Loader2 className="mr-2 h-4 w-4 animate-spin" />
													Memuat...
												</>
											) : (
												"Lihat lebih banyak"
											)}
										</Button>
									</div>
								)}
							</div>
						)}

						{activity &&
							(activity.reviews.length > 0 ||
								activity.completions.length > 0) && (
								<div className="w-full space-y-6">
									<div className="flex items-center justify-between">
										<h2 className="font-bold text-2xl tracking-tight">
											Aktivitas Terbaru
										</h2>
									</div>
									<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
										{activity.reviews.slice(0, 3).map((review) => (
											<ActivityCard
												book={review.book}
												date={review.createdAt}
												key={review.id}
												rating={review.rating}
												type="review"
											/>
										))}
										{activity.completions.slice(0, 3).map((completion) => (
											<ActivityCard
												book={completion.book}
												date={completion.finishedAt ?? completion.addedAt}
												key={completion.id}
												type="completion"
											/>
										))}
									</div>
								</div>
							)}

						{!profile.isPublic && (
							<div className="flex w-full items-center justify-center py-8">
								<p className="text-muted-foreground text-sm">
									Profil ini bersifat pribadi
								</p>
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
