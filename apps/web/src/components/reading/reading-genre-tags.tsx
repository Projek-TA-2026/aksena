import { Badge } from "@/components/ui/badge";

interface GenreTagsProps {
	genres: string[];
}

export function GenreTags({ genres }: GenreTagsProps) {
	if (genres.length === 0) {
		return null;
	}

	return (
		<div className="mt-1.5 flex gap-1 overflow-hidden">
			{genres.slice(0, 2).map((genre) => (
				<Badge
					className="h-5 rounded-md border-2 px-1.5 font-bold text-[0.55rem]"
					key={genre}
					variant="outline"
				>
					{genre}
				</Badge>
			))}
			{genres.length > 2 ? (
				<span className="font-bold text-[0.55rem] text-muted-foreground">
					+{genres.length - 2}
				</span>
			) : null}
		</div>
	);
}
