/**
 * Shared glue between bits-ui Dialog (used by Modal and Sheet) and panels that are not on
 * bits-ui yet. Those panels (Select, Combobox, DatePicker…) are moved to <body> by the
 * `portal` action, which marks them with `data-portal-layer`. Without this glue the dialog
 * would treat them as "outside": clicks in them would close it, its focus trap would pull
 * focus back out of a search box, and Escape would close the dialog with the panel.
 *
 * Panels built on bits-ui don't need any of this: bits-ui stacks its own layers.
 */

const PORTAL_LAYER = '[data-portal-layer]';

/** Only a click on the dialog's own backdrop closes it, not one in a portaled panel or a toast. */
export function closeOnlyFromBackdrop(event: PointerEvent) {
	const target = event.target;
	if (!(target instanceof Element) || !target.hasAttribute('data-dialog-overlay')) {
		event.preventDefault();
	}
}

/** Escape closes an open portaled panel first (the panel handles it), not the dialog. */
export function keepOpenWhilePanelOpen(event: KeyboardEvent) {
	if (document.querySelector(PORTAL_LAYER)) event.preventDefault();
}

/**
 * Lets focus enter portaled panels while the dialog traps focus. The listener runs on
 * `window` in the capture phase, before bits-ui's focus trap listener on `document`, and
 * stops the `focusin` from reaching it when the target is inside a portaled panel.
 */
export function allowFocusInPortalLayers() {
	const onFocusIn = (event: FocusEvent) => {
		const target = event.target;
		if (target instanceof Element && target.closest(PORTAL_LAYER)) event.stopPropagation();
	};
	window.addEventListener('focusin', onFocusIn, true);
	return () => window.removeEventListener('focusin', onFocusIn, true);
}
