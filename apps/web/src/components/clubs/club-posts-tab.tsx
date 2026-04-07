import { MessageCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ClubPost } from "./club-content.types";
import { PostCard } from "./club-post-card";

export function PostsTab({
	posts,
	isMember,
	isLiking,
	isCreatingPost,
	onLike,
	onCreatePost,
	onComment,
}: {
	posts: ClubPost[];
	isMember: boolean;
	isLiking: boolean;
	isCreatingPost: boolean;
	onLike: (postId: string) => void;
	onCreatePost: () => void;
	onComment: (postId: string) => void;
}) {
	if (posts.length === 0) {
		return (
			<Card className="border-white/10 bg-[#1a2332]">
				<CardContent className="flex flex-col items-center justify-center py-12">
					<MessageCircle className="mb-4 h-12 w-12 text-gray-600" />
					<p className="text-gray-400">Belum ada post</p>
					{isMember && (
						<Button
							className="mt-4"
							disabled={isCreatingPost}
							onClick={onCreatePost}
							type="button"
							variant="outline"
						>
							<Plus className="mr-1.5 h-4 w-4" />
							Buat Post Pertama
						</Button>
					)}
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{posts.map((post) => (
				<PostCard
					isLiking={isLiking}
					key={post.id}
					onComment={() => onComment(post.id)}
					onLike={() => onLike(post.id)}
					post={post}
				/>
			))}
		</div>
	);
}
