"use client";

import { useAtom } from "jotai";
import {
	ArrowRightLeft,
	BookOpen,
	ChevronLeft,
	LayoutDashboard,
	Shield,
	Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { leftSidebarCollapsedAtom } from "@/store/sidebar-store";

const adminNavigation = [
	{ name: "Dashboard", href: "/admin", icon: LayoutDashboard },
	{ name: "Users", href: "/admin/users", icon: Users },
	{ name: "Exchanges", href: "/admin/exchanges", icon: ArrowRightLeft },
	{ name: "Moderation", href: "/admin/moderation", icon: Shield },
] as const;

export default function AdminLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const pathname = usePathname();
	const router = useRouter();
	const [isCollapsed, setIsCollapsed] = useAtom(leftSidebarCollapsedAtom);
	const [isChecking, setIsChecking] = useState(true);
	const { data: session, isPending } = authClient.useSession();

	const user = session?.user as
		| (NonNullable<typeof session>["user"] & { isAdmin?: boolean })
		| undefined;

	useEffect(() => {
		if (!isPending) {
			if (user?.isAdmin) {
				setIsChecking(false);
			} else {
				router.push("/");
			}
		}
	}, [user, isPending, router]);

	if (isChecking || isPending) {
		return (
			<div className="flex h-screen items-center justify-center">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
			</div>
		);
	}

	if (!user?.isAdmin) {
		return null;
	}

	return (
		<div className="flex h-svh">
			<div
				className={cn(
					"relative flex flex-col border-border border-r bg-sidebar text-sidebar-foreground transition-all duration-300 ease-in-out",
					isCollapsed ? "w-20" : "w-64"
				)}
			>
				<Button
					className="absolute top-1/2 -right-3 z-50 h-6 w-6 -translate-y-1/2 rounded-full border border-border bg-background shadow-md hover:bg-accent"
					onClick={() => setIsCollapsed(!isCollapsed)}
					size="icon"
					variant="ghost"
				>
					<ChevronLeft
						className={cn(
							"h-3 w-3 transition-transform duration-300",
							isCollapsed && "rotate-180"
						)}
					/>
				</Button>

				<div
					className={cn(
						"flex h-16 items-center transition-all duration-300",
						isCollapsed ? "justify-center px-0" : "px-6"
					)}
				>
					<Link
						className={cn(
							"flex items-center font-bold text-xl transition-all duration-300",
							isCollapsed ? "justify-center gap-0" : "gap-2"
						)}
						href="/admin"
					>
						<Shield className="h-6 w-6 text-primary" />
						<span
							className={cn(
								"overflow-hidden transition-all duration-300",
								isCollapsed ? "w-0 opacity-0" : "w-auto opacity-100"
							)}
						>
							Admin
						</span>
					</Link>
				</div>

				<div className="px-4 py-2">
					<div
						className={cn(
							"mb-2 overflow-hidden px-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider transition-all duration-300",
							isCollapsed ? "h-0 opacity-0" : "h-auto opacity-100"
						)}
					>
						Administration
					</div>
					<nav className="space-y-1">
						{adminNavigation.map((item) => {
							const isActive =
								pathname === item.href ||
								(item.href !== "/admin" && pathname.startsWith(item.href));
							return (
								<Link
									className={cn(
										"flex items-center rounded-md py-2 font-medium text-sm transition-colors",
										isCollapsed ? "justify-center px-2" : "gap-3 px-3",
										isActive
											? "bg-sidebar-accent text-sidebar-accent-foreground"
											: "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
									)}
									href={item.href}
									key={item.name}
									title={isCollapsed ? item.name : undefined}
								>
									<item.icon className="h-4 w-4 shrink-0" />
									<span
										className={cn(
											"overflow-hidden transition-all duration-300",
											isCollapsed ? "w-0 opacity-0" : "w-auto opacity-100"
										)}
									>
										{item.name}
									</span>
								</Link>
							);
						})}
					</nav>
				</div>

				<div className="mt-auto border-border border-t p-4">
					<Link
						className={cn(
							"flex items-center rounded-md py-2 font-medium text-muted-foreground text-sm transition-colors hover:bg-sidebar-accent/50 hover:text-foreground",
							isCollapsed ? "justify-center px-2" : "gap-3 px-3"
						)}
						href="/"
						title={isCollapsed ? "Back to App" : undefined}
					>
						<BookOpen className="h-4 w-4 shrink-0" />
						<span
							className={cn(
								"overflow-hidden transition-all duration-300",
								isCollapsed ? "w-0 opacity-0" : "w-auto opacity-100"
							)}
						>
							Back to App
						</span>
					</Link>
				</div>
			</div>
			<div className="flex flex-1 flex-col overflow-y-auto bg-background">
				{children}
			</div>
		</div>
	);
}
