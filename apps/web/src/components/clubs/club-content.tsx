"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Settings, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { useSignInDialog } from "@/components/auth/sign-in-dialog-context";
import { ShareDialog } from "@/components/book-detail/share-dialog";
import {
	cancelOptimisticQuery,
	getOptimisticSnapshot,
	invalidateOptimisticQuery,
	restoreOptimisticSnapshot,
	updateOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import { AboutTab } from "./club-about-tab";
import type { ClubData } from "./club-content.types";
import { ClubContentSkeleton } from "./club-content-skeleton";
import { ErrorState } from "./club-error-state";
import { ClubHeader } from "./club-header";
import { MembersTab } from "./club-members-tab";
import { PostsTab } from "./club-posts-tab";
import type { ClubTab } from "./club-tabs";
import { CLUB_TAB_VALUES } from "./club-tabs";

export function ClubContent({ clubId }: { clubId: string }) {
	const router = useRouter();
	const { openDialog } = useSignInDialog();
	const { data: session } = authClient.useSession();
	const [activeTab, setActiveTab] = useQueryState(
		"tab",
		parseAsStringLiteral(CLUB_TAB_VALUES)
			.withDefault("posts")
			.withOptions({ history: "replace" })
	);
	const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
	const [newPostTitle, setNewPostTitle] = useState("");
	const [newPostContent, setNewPostContent] = useState("");
	const [commentTargetPostId, setCommentTargetPostId] = useState<string | null>(
		null
	);
	const [commentContent, setCommentContent] = useState("");
	const clubQueryKey = orpc.community.getClubById.queryKey({
		input: { clubId },
	});

	const {
		data: club,
		isLoading,
		error,
		refetch,
	} = useQuery(orpc.community.getClubById.queryOptions({ input: { clubId } }));

	const joinMutation = useMutation(
		orpc.community.joinClub.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(clubQueryKey);
				const previousClub = getOptimisticSnapshot<ClubData>(clubQueryKey);
				if (previousClub && session?.user) {
					updateOptimisticData<ClubData>(clubQueryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							members: [
								...currentData.members,
								{
									id: `temp-${session.user.id}`,
									role: "MEMBER" as const,
									clubId,
									userId: session.user.id,
									joinedAt: new Date(),
									user: {
										id: session.user.id,
										name: session.user.name ?? null,
										image: session.user.image ?? null,
									},
								},
							],
							userMembership: {
								id: `temp-${session.user.id}`,
								role: "MEMBER" as const,
								clubId,
								userId: session.user.id,
								joinedAt: new Date(),
							},
							_count: {
								...currentData._count,
								members: (currentData._count?.members ?? 0) + 1,
							},
						};
					});
				}
				return { previousClub };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(clubQueryKey, context?.previousClub);
			},
			onSettled: () => {
				invalidateOptimisticQuery(clubQueryKey);
			},
		})
	);

	const leaveMutation = useMutation(
		orpc.community.leaveClub.mutationOptions({
			onMutate: async () => {
				await cancelOptimisticQuery(clubQueryKey);
				const previousClub = getOptimisticSnapshot<ClubData>(clubQueryKey);
				if (previousClub && session?.user) {
					updateOptimisticData<ClubData>(clubQueryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							members: currentData.members.filter(
								(member) => member.user.id !== session.user.id
							),
							userMembership: null,
							_count: {
								...currentData._count,
								members: Math.max((currentData._count?.members ?? 1) - 1, 0),
							},
						};
					});
				}
				return { previousClub };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(clubQueryKey, context?.previousClub);
			},
			onSettled: () => {
				invalidateOptimisticQuery(clubQueryKey);
			},
		})
	);

	const likeMutation = useMutation(
		orpc.community.likePost.mutationOptions({
			onMutate: async (variables) => {
				await cancelOptimisticQuery(clubQueryKey);
				const previousClub = getOptimisticSnapshot<ClubData>(clubQueryKey);
				if (previousClub) {
					updateOptimisticData<ClubData>(clubQueryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							posts: currentData.posts.map((post) => {
								if (post.id !== variables.postId) {
									return post;
								}

								const newIsLiked = !post.isLiked;
								return {
									...post,
									isLiked: newIsLiked,
									_count: {
										...post._count,
										likes: (post._count?.likes ?? 0) + (newIsLiked ? 1 : -1),
									},
								};
							}),
						};
					});
				}
				return { previousClub };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(clubQueryKey, context?.previousClub);
			},
			onSettled: () => {
				invalidateOptimisticQuery(clubQueryKey);
			},
		})
	);

	const updateRoleMutation = useMutation(
		orpc.community.updateClubMemberRole.mutationOptions({
			onMutate: async (variables) => {
				await cancelOptimisticQuery(clubQueryKey);
				const previousClub = getOptimisticSnapshot<ClubData>(clubQueryKey);
				if (previousClub) {
					updateOptimisticData<ClubData>(clubQueryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						return {
							...currentData,
							members: currentData.members.map((member) => {
								if (member.id === variables.memberId) {
									return { ...member, role: variables.role };
								}

								return member;
							}),
						};
					});
				}
				return { previousClub };
			},
			onError: (_err, _variables, context) => {
				restoreOptimisticSnapshot(clubQueryKey, context?.previousClub);
			},
			onSettled: () => {
				invalidateOptimisticQuery(clubQueryKey);
			},
		})
	);

	const createPostMutation = useMutation(
		orpc.community.createPost.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(clubQueryKey);
				setIsCreatePostOpen(false);
				setNewPostTitle("");
				setNewPostContent("");
			},
		})
	);

	const createCommentMutation = useMutation(
		orpc.community.createComment.mutationOptions({
			onSuccess: () => {
				invalidateOptimisticQuery(clubQueryKey);
				setCommentTargetPostId(null);
				setCommentContent("");
			},
		})
	);

	if (isLoading) {
		return <ClubContentSkeleton />;
	}

	if (error || !club) {
		return (
			<div className="min-h-screen bg-[#0f1419] font-sans text-white">
				<header className="sticky top-0 z-50 flex h-16 items-center border-white/10 border-b bg-[#0f1419]/95 px-4 backdrop-blur-sm md:px-8">
					<Button onClick={() => router.back()} variant="ghost">
						<ArrowLeft className="h-5 w-5" />
						<span className="font-medium text-base">Kembali</span>
					</Button>
				</header>
				<ErrorState message="Club tidak ditemukan" onRetry={() => refetch()} />
			</div>
		);
	}

	const isMember = !!club.userMembership;
	const userRole = club.userMembership?.role;
	const isAdmin = userRole === "OWNER" || userRole === "ADMIN";
	const isProcessing = joinMutation.isPending || leaveMutation.isPending;

	const handleJoinLeave = () => {
		if (!session?.user) {
			openDialog({ mode: "sign-in" });
			return;
		}

		if (isMember) {
			leaveMutation.mutate({ clubId });
			return;
		}

		joinMutation.mutate({ clubId });
	};

	const handleLike = (postId: string) => {
		if (!session?.user) {
			openDialog({ mode: "sign-in" });
			return;
		}

		likeMutation.mutate({ postId });
	};

	const openCreatePostDialog = () => {
		if (!session?.user) {
			openDialog({ mode: "sign-in" });
			return;
		}

		setActiveTab("posts").catch(() => undefined);
		setIsCreatePostOpen(true);
	};

	const handleCreatePost = () => {
		const content = newPostContent.trim();
		if (content.length === 0) {
			return;
		}

		createPostMutation.mutate({
			clubId,
			content,
			title: newPostTitle.trim() || undefined,
		});
	};

	const openCommentDialog = (postId: string) => {
		if (!session?.user) {
			openDialog({ mode: "sign-in" });
			return;
		}

		setCommentTargetPostId(postId);
	};

	const handleCreateComment = () => {
		if (!commentTargetPostId) {
			return;
		}

		const content = commentContent.trim();
		if (content.length === 0) {
			return;
		}

		createCommentMutation.mutate({
			postId: commentTargetPostId,
			content,
		});
	};

	const handleRoleChange = (memberId: string, role: "ADMIN" | "MEMBER") => {
		updateRoleMutation.mutate({ clubId, memberId, role });
	};

	const shareUrl =
		typeof window === "undefined"
			? `/clubs/${clubId}`
			: `${window.location.origin}/clubs/${clubId}`;
	const commentTargetPost =
		commentTargetPostId === null
			? null
			: (club.posts.find((post) => post.id === commentTargetPostId) ?? null);

	return (
		<div className="min-h-screen bg-[#0f1419] font-sans text-white selection:bg-teal-500/30">
			<header className="sticky top-0 z-50 flex h-16 items-center justify-between border-white/10 border-b bg-[#0f1419]/95 px-4 backdrop-blur-sm md:px-8">
				<Button onClick={() => router.back()} variant="ghost">
					<ArrowLeft className="h-5 w-5" />
					<span className="font-medium text-base">Kembali</span>
				</Button>
				<div className="flex items-center gap-2">
					<ShareDialog
						description={
							club.description ?? "Gabung ke komunitas klub membaca ini"
						}
						title={club.name}
						url={shareUrl}
					>
						<Button
							className="text-gray-400 hover:bg-white/10 hover:text-white"
							size="icon"
							type="button"
							variant="ghost"
						>
							<Share2 className="h-5 w-5" />
						</Button>
					</ShareDialog>
					{isAdmin && (
						<Button
							className="text-gray-400 hover:bg-white/10 hover:text-white"
							onClick={() => setActiveTab("members").catch(() => undefined)}
							size="icon"
							type="button"
							variant="ghost"
						>
							<Settings className="h-5 w-5" />
						</Button>
					)}
				</div>
			</header>

			<main className="container mx-auto max-w-5xl px-4 py-8 md:px-6">
				<ClubHeader
					club={club}
					isMember={isMember}
					isProcessing={isProcessing}
					onCreatePost={openCreatePostDialog}
					onJoinLeave={handleJoinLeave}
				/>

				<Tabs
					className="mt-8"
					onValueChange={(value: string) =>
						setActiveTab(value as ClubTab | null)
					}
					value={activeTab}
				>
					<TabsList className="bg-transparent" variant="line">
						<TabsTrigger value="posts">Posts</TabsTrigger>
						<TabsTrigger value="members">Anggota</TabsTrigger>
						<TabsTrigger value="about">Tentang</TabsTrigger>
					</TabsList>

					<TabsContent className="mt-6" value="posts">
						<PostsTab
							isCreatingPost={createPostMutation.isPending}
							isLiking={likeMutation.isPending}
							isMember={isMember}
							onComment={openCommentDialog}
							onCreatePost={openCreatePostDialog}
							onLike={handleLike}
							posts={club.posts ?? []}
						/>
					</TabsContent>

					<TabsContent className="mt-6" value="members">
						<MembersTab
							currentUserRole={userRole}
							isUpdating={updateRoleMutation.isPending}
							members={club.members}
							onRoleChange={handleRoleChange}
						/>
					</TabsContent>

					<TabsContent className="mt-6" value="about">
						<AboutTab club={club} />
					</TabsContent>
				</Tabs>
			</main>

			<Dialog
				onOpenChange={(open) => {
					setIsCreatePostOpen(open);
					if (!open) {
						setNewPostTitle("");
						setNewPostContent("");
					}
				}}
				open={isCreatePostOpen}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Buat Post Baru</DialogTitle>
						<DialogDescription>
							Bagikan update, pertanyaan, atau rekomendasi untuk anggota club.
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-3">
						<Input
							onChange={(event) => setNewPostTitle(event.target.value)}
							placeholder="Judul (opsional)"
							value={newPostTitle}
						/>
						<Textarea
							className="min-h-[140px]"
							onChange={(event) => setNewPostContent(event.target.value)}
							placeholder="Tulis isi post..."
							value={newPostContent}
						/>
					</div>

					<DialogFooter>
						<Button
							onClick={() => setIsCreatePostOpen(false)}
							type="button"
							variant="outline"
						>
							Batal
						</Button>
						<Button
							disabled={
								createPostMutation.isPending ||
								newPostContent.trim().length === 0
							}
							onClick={handleCreatePost}
							type="button"
						>
							{createPostMutation.isPending ? "Memposting..." : "Post"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setCommentTargetPostId(null);
						setCommentContent("");
					}
				}}
				open={commentTargetPostId !== null}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Tulis Komentar</DialogTitle>
						<DialogDescription>
							{commentTargetPost?.title
								? `Komentari post: ${commentTargetPost.title}`
								: "Tambahkan komentar untuk post ini."}
						</DialogDescription>
					</DialogHeader>

					<Textarea
						className="min-h-[120px]"
						onChange={(event) => setCommentContent(event.target.value)}
						placeholder="Tulis komentar..."
						value={commentContent}
					/>

					<DialogFooter>
						<Button
							onClick={() => {
								setCommentTargetPostId(null);
								setCommentContent("");
							}}
							type="button"
							variant="outline"
						>
							Batal
						</Button>
						<Button
							disabled={
								createCommentMutation.isPending ||
								commentTargetPostId === null ||
								commentContent.trim().length === 0
							}
							onClick={handleCreateComment}
							type="button"
						>
							{createCommentMutation.isPending ? "Mengirim..." : "Kirim"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
