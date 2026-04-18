"use client";

import { FileText, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export function SynopsisSection({
	description,
	isExpanded,
	onToggle,
}: {
	description: string;
	isExpanded: boolean;
	onToggle: () => void;
}) {
	return (
		<div
			className="space-y-4 rounded-2xl border-2 border-border bg-card p-5 shadow-sm"
			style={{ animation: "brick-stagger 0.5s ease-out 0.3s both" }}
		>
			<div className="flex items-center gap-2 font-extrabold text-lg">
				<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-primary bg-primary shadow-sm">
					<FileText className="h-4 w-4 text-primary-foreground" />
				</div>
				<h2>Sinopsis</h2>
				<Sparkles className="h-3.5 w-3.5 text-accent" />
			</div>
			<div className="relative space-y-4 text-muted-foreground leading-relaxed">
				<p className={cn(!isExpanded && "line-clamp-3")}>{description}</p>
				<button
					className="font-extrabold text-primary text-sm hover:text-primary/80 hover:underline focus:outline-none"
					onClick={onToggle}
					type="button"
				>
					{isExpanded ? "Sembunyikan" : "Baca Selengkapnya"}
				</button>
			</div>
		</div>
	);
}
