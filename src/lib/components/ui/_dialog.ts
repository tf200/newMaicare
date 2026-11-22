/**
 * Shared behavior for Modal and Sheet (bits-ui Dialog).
 *
 * Only a click on the dialog's own backdrop closes it. bits-ui would also close it on a click
 * in anything else outside the dialog, such as a toast. Floating panels built on bits-ui
 * (Select, Combobox, DatePicker…) are stacked as layers above the dialog by bits-ui itself.
 */
export function closeOnlyFromBackdrop(event: PointerEvent) {
	const target = event.target;
	if (!(target instanceof Element) || !target.hasAttribute('data-dialog-overlay')) {
		event.preventDefault();
	}
}
