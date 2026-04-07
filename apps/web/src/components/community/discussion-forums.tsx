"use client";

import { MessageSquareQuote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface Discussion {
	id: string;
	title: string | null;
	author: {
		name: string;
		image: string | null;
	};
	createdAt: Date;
	_count: {
		comments: number;
	};
}

export function DiscussionForums({
	discussions,
}: {
	discussions?: Discussion[];
}) {
	return (
		<section className="space-y-4">
			<h2 className="flex items-center gap-2 font-extrabold text-lg">
				<MessageSquareQuote className="h-5 w-5 text-accent" />
				Discussion Forums
			</h2>

			<div className="space-y-4">
				{discussions?.map((item) => (
					<Card
						className="group cursor-pointer border-2 border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
						key={item.id}
					>
						<CardContent className="p-4">
							<div className="mb-2 font-bold text-[10px] text-accent uppercase tracking-wider">
								TRENDING
							</div>
							<h3 className="mb-2 font-extrabold text-base transition-colors group-hover:text-primary">
								{item.title || "Untitled Discussion"}
							</h3>
							<div className="flex justify-between font-bold text-muted-foreground text-xs uppercase tracking-wider">
								<span>{item._count.comments} replies</span>
								<span>{new Date(item.createdAt).toLocaleDateString()}</span>
							</div>
						</CardContent>
					</Card>
				))}
			</div>
		</section>
	);
}
