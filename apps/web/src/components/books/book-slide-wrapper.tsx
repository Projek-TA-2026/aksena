"use client";

import type { ReactNode } from "react";
import { useIntersectionObserver } from "@/hooks";

interface BookSlideWrapperProps {
	book: {
		id: string;
		[key: string]: unknown;
	};
	children: ReactNode;
	index: number;
	onVisibilityChange: (index: number, isIntersecting: boolean) => void;
	root: Element | null;
}

export function BookSlideWrapper({
	book,
	children,
	index,
	onVisibilityChange,
	root,
}: BookSlideWrapperProps) {
	const { ref } = useIntersectionObserver({
		threshold: 0.5,
		root,
		onChange: (isIntersecting) => {
			onVisibilityChange(index, isIntersecting);
		},
	});

	return (
		<div
			className="flex h-full items-center justify-center"
			data-index={index}
			key={book.id}
			ref={ref}
			style={{
				scrollSnapAlign: "start",
				scrollSnapStop: "always",
			}}
		>
			{children}
		</div>
	);
}
