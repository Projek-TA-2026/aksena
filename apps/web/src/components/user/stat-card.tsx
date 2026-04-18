import type { ComponentType } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
	label: string;
	value: number | string;
	icon?: ComponentType<{ className?: string }>;
}

export function StatCard({ label, value, icon: Icon }: StatCardProps) {
	return (
		<Card className="border-none bg-card shadow-sm transition-colors hover:bg-card/80">
			<CardContent className="flex flex-col items-center justify-center p-6 text-center">
				<span className="mb-1 flex items-center gap-2 font-extrabold text-3xl">
					{value}
					{Icon && <Icon className="h-5 w-5 text-primary" />}
				</span>
				<span className="font-medium text-muted-foreground text-sm">
					{label}
				</span>
			</CardContent>
		</Card>
	);
}
