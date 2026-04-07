import { Heart, MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ClubPost } from "./club-content.types";
import { formatRelativeDate } from "./club-content.utils";

export function PostCard({
	post,
	onLike,
	onComment,
	isLiking,
}: {
	post: ClubPost;
	onLike: () => void;
	onComment: () => void;
	isLiking: boolean;
}) {
	return (
		<Card className="border-white/10 bg-[#1a2332] transition-colors hover:border-white/20">
			<CardContent className="p-4">
				<div className="mb-3 flex items-start justify-between">
					<div className="flex items-center gap-3">
						<Avatar className="h-8 w-8">
							<AvatarImage src={post.author.image ?? undefined} />
							<AvatarFallback className="text-xs">
								{post.author.name?.slice(0, 2).toUpperCase() ?? "??"}
							</AvatarFallback>
						</Avatar>
						<div>
							<p className="font-medium text-sm">
								{post.author.name ?? "Anonim"}
							</p>
							<p className="text-gray-500 text-xs">
								{formatRelativeDate(post.createdAt)}
							</p>
						</div>
					</div>
				</div>
				{post.title && (
					<h3 className="mb-2 font-semibold text-white">{post.title}</h3>
				)}
				<p className="mb-4 line-clamp-3 text-gray-300 text-sm leading-relaxed">
					{post.content}
				</p>
				<div className="flex items-center gap-4 text-gray-500 text-sm">
					<button
						className={cn(
							"flex items-center gap-1.5 transition-colors",
							post.isLiked ? "text-red-400" : "hover:text-white"
						)}
						disabled={isLiking}
						onClick={onLike}
						type="button"
					>
						<Heart className={cn("h-4 w-4", post.isLiked && "fill-red-400")} />
						<span>{post._count?.likes ?? 0}</span>
					</button>
					<button
						className="flex items-center gap-1.5 transition-colors hover:text-white"
						onClick={onComment}
						type="button"
					>
						<MessageCircle className="h-4 w-4" />
						<span>{post._count?.comments ?? 0}</span>
					</button>
				</div>
			</CardContent>
		</Card>
	);
}
