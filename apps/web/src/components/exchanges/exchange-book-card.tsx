"use client";

import { MapPin, Sparkles } from "lucide-react";
import Image from "next/image";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BookCoverPlaceholder } from "@/components/ui/book-cover-placeholder";
import { cn } from "@/lib/utils";

interface ExchangeBookCardProps {
	title: string;
	author: string;
	image?: string;
	distance: string;
	user: {
		name: string;
		image?: string;
		avatarFallback: string;
	};
	badges?: {
		text: string;
		variant: "default" | "secondary" | "destructive" | "outline";
		className?: string;
	}[];
	className?: string;
	index?: number;
}

export function ExchangeBookCard({
	title,
	author,
	image,
	distance,
	user,
	badges,
	className,
	index = 0,
}: ExchangeBookCardProps) {
	return (
		<div
			className={cn(
				"group flex flex-col overflow-hidden rounded-xl border-2 border-border bg-card shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,0.15)]",
				className
			)}
			style={{
				animation: "lego-pop 0.4s ease-out both",
				animationDelay: `${index * 50}ms`,
			}}
		>
			<div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
				{image ? (
					<Image
						alt={title}
						className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
						fill
						sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
						src={image}
					/>
				) : (
					<BookCoverPlaceholder title={title} />
				)}

				<div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-lg border-2 border-border bg-card/95 px-2 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] backdrop-blur-sm">
					<MapPin className="h-3 w-3 shrink-0 text-primary" />
					<span className="font-bold text-[10px]">{distance}</span>
				</div>

				<div className="absolute top-2 right-2">
					<div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary/30 bg-primary/10 opacity-0 transition-opacity group-hover:opacity-100">
						<Sparkles className="h-3 w-3 text-primary" />
					</div>
				</div>

				<div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card/90 to-transparent" />
			</div>

			<div className="flex flex-1 flex-col p-4">
				<div className="mb-3 space-y-1.5">
					<h3 className="line-clamp-1 font-extrabold text-base leading-tight group-hover:text-primary">
						{title}
					</h3>
					<div className="flex flex-wrap items-center gap-2">
						<p className="line-clamp-1 font-medium text-muted-foreground text-xs">
							{author}
						</p>
						{badges?.map((badge) => (
							<Badge
								className={cn(
									"h-4 rounded border border-border px-1.5 font-bold text-[9px] uppercase tracking-wider shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)]",
									badge.className
								)}
								key={badge.text}
								variant={badge.variant}
							>
								{badge.text}
							</Badge>
						))}
					</div>
				</div>

				<div className="mt-auto flex items-center gap-2 border-border/40 border-t-2 pt-3">
					<Avatar className="h-7 w-7 border-2 border-border shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)]">
						<AvatarImage src={user.image} />
						<AvatarFallback className="font-bold text-[10px]">
							{user.avatarFallback}
						</AvatarFallback>
					</Avatar>
					<span className="line-clamp-1 flex-1 font-semibold text-muted-foreground text-xs">
						{user.name}
					</span>
				</div>
			</div>
		</div>
	);
}
