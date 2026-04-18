"use client";

import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({
	message,
	onRetry,
}: {
	message: string;
	onRetry?: () => void;
}) {
	return (
		<div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
			<div
				className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-border bg-muted shadow-sm"
				style={{ animation: "lego-pop 0.5s ease-out both" }}
			>
				<BookOpen className="h-8 w-8 text-muted-foreground" />
			</div>
			<p className="font-extrabold text-lg">{message}</p>
			{onRetry && (
				<Button
					className="gap-2 rounded-xl border-2 font-extrabold shadow-sm"
					onClick={onRetry}
					variant="outline"
				>
					Coba Lagi
				</Button>
			)}
		</div>
	);
}
