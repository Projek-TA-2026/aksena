import { cn } from "@/lib/utils";

const ROW_BASE =
	"flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors";

export const getResultRowClassName = (isSelected: boolean): string => {
	return cn(
		ROW_BASE,
		isSelected
			? "bg-sidebar-accent text-sidebar-accent-foreground"
			: "text-foreground/80 hover:bg-sidebar-accent/50"
	);
};
