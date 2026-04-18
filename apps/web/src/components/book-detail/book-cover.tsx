"use client";

import { BookOpen, Eye } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";

export function BookCover({
	coverUrl,
	title,
}: {
	coverUrl?: string | null;
	title: string;
}) {
	return (
		<div
			className="mx-auto max-w-[250px] space-y-4 md:sticky md:top-24 md:mx-0 md:max-w-none"
			style={{ animation: "lego-pop 0.5s ease-out both" }}
		>
			{/* Cover — LEGO brick frame */}
			<div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border-2 border-border shadow-lg">
				{coverUrl ? (
					<Image
						alt={title}
						className="object-cover transition-transform duration-500 hover:scale-105"
						fill
						priority
						src={coverUrl}
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center bg-muted">
						<BookOpen className="h-16 w-16 text-muted-foreground/30" />
					</div>
				)}
			</div>

			{/* LEGO stud divider */}
			<div className="flex items-center justify-center gap-1.5">
				{Array.from({ length: 6 }).map((_, i) => (
					<div
						className="h-2 w-2 rounded-full bg-foreground/[0.06]"
						key={`cover-stud-${i.toString()}`}
						style={{
							animation: "stud-pulse 3s ease-in-out infinite",
							animationDelay: `${i * 150}ms`,
						}}
					/>
				))}
			</div>

			<Button
				className="w-full gap-2 rounded-xl border-2 font-extrabold shadow-sm"
				variant="outline"
			>
				<Eye className="h-4 w-4" />
				Pratinjau
			</Button>
		</div>
	);
}
