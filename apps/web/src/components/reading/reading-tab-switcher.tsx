import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { TABS, type TabValue } from "./reading-list-content.shared";

export function TabSwitcher({
	activeTab,
	tabCounts,
	onTabChange,
}: {
	activeTab: TabValue;
	tabCounts: Record<TabValue, number>;
	onTabChange: (tab: TabValue) => void;
}) {
	return (
		<div
			className="scrollbar-hide mb-4 flex gap-2 overflow-x-auto rounded-xl border-2 border-border bg-muted/50 p-1.5"
			style={{ animation: "brick-stagger 0.5s ease-out 0.2s both" }}
		>
			{TABS.map((tab, index) => {
				const Icon = tab.icon;
				const isActive = activeTab === tab.value;
				const count = tabCounts[tab.value];

				return (
					<button
						className={cn(
							"flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border-2 px-3 py-2 font-extrabold text-xs transition-all duration-200",
							isActive
								? "border-primary bg-card shadow-sm"
								: "border-transparent hover:-translate-y-0.5 hover:border-border hover:bg-card/50"
						)}
						key={tab.value}
						onClick={() => onTabChange(tab.value)}
						style={{
							animation: "brick-stagger 0.3s ease-out both",
							animationDelay: `${(index + 1) * 60 + 250}ms`,
						}}
						type="button"
					>
						<Icon
							className={cn(
								"h-3.5 w-3.5",
								isActive ? "text-primary" : "text-muted-foreground"
							)}
						/>
						<span className="hidden sm:inline">{tab.label}</span>
						{count > 0 ? (
							<Badge
								className={cn(
									"h-5 rounded-md border-2 px-1.5 font-extrabold text-[0.55rem]",
									isActive ? "border-primary" : "border-transparent opacity-60"
								)}
								variant={isActive ? "default" : "secondary"}
							>
								{count}
							</Badge>
						) : null}
					</button>
				);
			})}
		</div>
	);
}
