"use client";

import { useMutation } from "@tanstack/react-query";
import { MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import {
	cancelOptimisticQuery,
	getOptimisticSnapshot,
	invalidateOptimisticQuery,
	restoreOptimisticSnapshot,
	updateOptimisticData,
} from "@/components/brainrot/optimistic-infinite-cache";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";
import type { GroupData } from "./group-content.types";
import {
	formatRelativeDate,
	getInitials,
	getReadingGroupQueryKey,
} from "./group-content.utils";

interface DiscussionSectionProps {
	posts: GroupData["posts"];
	groupId: string;
	isMember: boolean;
}

export function DiscussionSection({
	posts,
	groupId,
	isMember,
}: DiscussionSectionProps) {
	const [newPostContent, setNewPostContent] = useState("");
	const [replyingTo, setReplyingTo] = useState<string | null>(null);
	const [replyContent, setReplyContent] = useState("");
	const { data: session } = authClient.useSession();
	const queryKey = getReadingGroupQueryKey(groupId);

	const createPostMutation = useMutation(
		orpc.community.createPost.mutationOptions({
			onMutate: async (variables) => {
				await cancelOptimisticQuery(queryKey);
				const previousData = getOptimisticSnapshot<GroupData>(queryKey);

				if (previousData && session?.user) {
					updateOptimisticData<GroupData>(queryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						const optimisticPost: GroupData["posts"][number] = {
							id: `temp-${Date.now()}`,
							content: variables.content,
							createdAt: new Date(),
							updatedAt: new Date(),
							title: null,
							bookId: null,
							viewCount: 0,
							author: {
								id: session.user.id,
								name: session.user.name ?? null,
								image: session.user.image ?? null,
							},
							authorId: session.user.id,
							comments: [],
							_count: { comments: 0 },
							clubId: null,
							likesCount: 0,
							isPinned: false,
						};

						return {
							...currentData,
							posts: [optimisticPost, ...currentData.posts],
						};
					});
				}

				setNewPostContent("");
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

	const createCommentMutation = useMutation(
		orpc.community.createComment.mutationOptions({
			onMutate: async (variables) => {
				await cancelOptimisticQuery(queryKey);
				const previousData = getOptimisticSnapshot<GroupData>(queryKey);

				if (previousData && session?.user) {
					updateOptimisticData<GroupData>(queryKey, (currentData) => {
						if (!currentData) {
							return currentData;
						}

						const optimisticComment: GroupData["posts"][number]["comments"][number] =
							{
								id: `temp-comment-${Date.now()}`,
								content: variables.content,
								createdAt: new Date(),
								updatedAt: new Date(),
								author: {
									id: session.user.id,
									name: session.user.name ?? null,
									image: session.user.image ?? null,
								},
								authorId: session.user.id,
								postId: variables.postId,
								parentId: null,
								likesCount: 0,
								isEdited: false,
							};

						return {
							...currentData,
							posts: currentData.posts.map((post) =>
								post.id === variables.postId
									? {
											...post,
											comments: [...post.comments, optimisticComment],
											_count: {
												...post._count,
												comments: post._count.comments + 1,
											},
										}
									: post
							),
						};
					});
				}

				setReplyContent("");
				setReplyingTo(null);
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

	const handleCreatePost = () => {
		if (!newPostContent.trim()) {
			return;
		}

		createPostMutation.mutate({
			content: newPostContent,
			bookId: groupId,
		});
	};

	const handleCreateComment = (postId: string) => {
		if (!replyContent.trim()) {
			return;
		}

		createCommentMutation.mutate({
			postId,
			content: replyContent,
		});
	};

	return (
		<Card className="border-border/40 bg-card/50">
			<CardHeader className="pb-2">
				<div className="flex items-center justify-between">
					<h2 className="font-semibold text-lg">Diskusi</h2>
					<span className="text-muted-foreground text-sm">
						{posts.length} postingan
					</span>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{isMember && (
					<div className="space-y-3">
						<Textarea
							className="min-h-[80px] resize-none"
							onChange={(event) => setNewPostContent(event.target.value)}
							placeholder="Bagikan pemikiranmu tentang buku ini..."
							value={newPostContent}
						/>
						<Button
							className="gap-2"
							disabled={!newPostContent.trim() || createPostMutation.isPending}
							onClick={handleCreatePost}
							size="sm"
						>
							<Send className="h-4 w-4" />
							{createPostMutation.isPending ? "Mengirim..." : "Kirim"}
						</Button>
					</div>
				)}

				<div className="space-y-4">
					{posts.length === 0 ? (
						<div className="flex flex-col items-center justify-center py-8 text-center">
							<MessageCircle className="mb-3 h-10 w-10 text-muted-foreground/50" />
							<p className="text-muted-foreground">Belum ada diskusi</p>
							{isMember && (
								<p className="mt-1 text-muted-foreground text-sm">
									Jadilah yang pertama memulai diskusi
								</p>
							)}
						</div>
					) : (
						posts.map((post) => (
							<div
								className="rounded-lg border border-border/40 bg-muted/20 p-4"
								key={post.id}
							>
								<div className="mb-3 flex items-start gap-3">
									<Avatar className="h-8 w-8">
										<AvatarImage src={post.author.image ?? undefined} />
										<AvatarFallback>
											{getInitials(post.author.name)}
										</AvatarFallback>
									</Avatar>
									<div className="flex-1">
										<div className="flex items-center gap-2">
											<span className="font-medium text-sm">
												{post.author.name ?? "Anonim"}
											</span>
											<span className="text-muted-foreground text-xs">
												{formatRelativeDate(post.createdAt)}
											</span>
										</div>
										<p className="mt-1 text-muted-foreground text-sm leading-relaxed">
											{post.content}
										</p>
									</div>
								</div>

								{post.comments.length > 0 && (
									<div className="ml-11 space-y-2 border-border/40 border-l pl-4">
										{post.comments.map((comment) => (
											<div className="flex items-start gap-2" key={comment.id}>
												<Avatar className="h-5 w-5">
													<AvatarImage
														src={comment.author.image ?? undefined}
													/>
													<AvatarFallback className="text-[8px]">
														{getInitials(comment.author.name)}
													</AvatarFallback>
												</Avatar>
												<div>
													<span className="font-medium text-xs">
														{comment.author.name ?? "Anonim"}
													</span>
													<p className="text-muted-foreground text-xs">
														{comment.content}
													</p>
												</div>
											</div>
										))}
									</div>
								)}

								{isMember && (
									<div className="mt-3">
										{replyingTo === post.id ? (
											<div className="flex gap-2">
												<input
													className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
													onChange={(event) =>
														setReplyContent(event.target.value)
													}
													onKeyDown={(event) => {
														if (event.key === "Enter" && !event.shiftKey) {
															event.preventDefault();
															handleCreateComment(post.id);
														}
													}}
													placeholder="Tulis balasan..."
													value={replyContent}
												/>
												<Button
													className="h-7"
													disabled={
														!replyContent.trim() ||
														createCommentMutation.isPending
													}
													onClick={() => handleCreateComment(post.id)}
													size="sm"
												>
													Balas
												</Button>
												<Button
													className="h-7"
													onClick={() => {
														setReplyingTo(null);
														setReplyContent("");
													}}
													size="sm"
													variant="ghost"
												>
													Batal
												</Button>
											</div>
										) : (
											<button
												className="font-medium text-primary text-xs hover:underline"
												onClick={() => setReplyingTo(post.id)}
												type="button"
											>
												Balas
											</button>
										)}
									</div>
								)}
							</div>
						))
					)}
				</div>
			</CardContent>
		</Card>
	);
}
