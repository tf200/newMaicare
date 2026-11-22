export type SelectSize = 'sm' | 'md' | 'lg';

/** Field heights: sm 32px, md 36px (default), lg 40px. min-h so multi-value fields can grow. */
export const selectSizeClasses: Record<SelectSize, string> = {
	sm: 'min-h-8 py-1 px-2.5 text-xs',
	md: 'min-h-9 py-[7px] px-3 text-sm',
	lg: 'min-h-10 py-[9px] px-3.5 text-sm'
};

/** MultiSelect: its trigger button inside the field has its own padding, so the field pads less. */
export const multiSelectSizeClasses: Record<SelectSize, string> = {
	sm: 'min-h-8 py-0 px-1.5 text-xs',
	md: 'min-h-9 py-[3px] px-2 text-sm',
	lg: 'min-h-10 py-[5px] px-2.5 text-sm'
};
