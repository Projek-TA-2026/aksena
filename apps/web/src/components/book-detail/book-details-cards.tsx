"use client";

import { Card, CardContent } from "@/components/ui/card";

interface DetailBrickProps {
	label: string;
	value: string | number;
	index: number;
	className?: string;
}

function DetailBrick({ label, value, index, className }: DetailBrickProps) {
	return (
		<Card
			className={`border-2 border-border shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${className ?? ""}`}
			style={{
				animation: "brick-stagger 0.3s ease-out both",
				animationDelay: `${(index + 1) * 60 + 200}ms`,
			}}
		>
			<CardContent className="flex flex-col items-center justify-center gap-1 p-3">
				<span className="font-bold text-[0.6rem] text-muted-foreground uppercase tracking-wider">
					{label}
				</span>
				<span
					className="truncate font-extrabold text-lg leading-tight"
					title={String(value)}
				>
					{value}
				</span>
			</CardContent>
		</Card>
	);
}

export function BookDetailsCards({
	pageCount,
	language,
	publisher,
	isbn10,
	isbn13,
}: {
	pageCount?: number | null;
	language?: string | null;
	publisher?: string | null;
	isbn10?: string | null;
	isbn13?: string | null;
}) {
	let brickIndex = 0;

	return (
		<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
			{pageCount ? (
				<DetailBrick index={brickIndex++} label="HALAMAN" value={pageCount} />
			) : null}
			{language ? (
				<DetailBrick index={brickIndex++} label="BAHASA" value={language} />
			) : null}
			{publisher ? (
				<DetailBrick
					className="col-span-2 sm:col-span-1"
					index={brickIndex++}
					label="PENERBIT"
					value={publisher}
				/>
			) : null}
			{isbn10 || isbn13 ? (
				<DetailBrick
					className="col-span-2 sm:col-span-1"
					index={brickIndex++}
					label="ISBN"
					value={isbn13 ?? isbn10 ?? ""}
				/>
			) : null}
		</div>
	);
}
