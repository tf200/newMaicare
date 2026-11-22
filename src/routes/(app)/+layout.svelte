<script lang="ts">
	import { onDestroy } from 'svelte';
	import Sidebar from '$lib/components/layout/Sidebar.svelte';
	import AppHeader from '$lib/components/layout/AppHeader.svelte';
	import Toast from '$lib/components/ui/Toast.svelte';
	import { setWebSocketState } from '$lib/api/ws.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { setBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { setToastState } from '$lib/state/toast.svelte';

	const auth = getAuthState();
	const ws = setWebSocketState();
	setBreadcrumbsState();
	const toast = setToastState();

	$effect(() => {
		if (auth.isAuthenticated) {
			ws.connect();
		} else {
			ws.disconnect();
		}
	});

	onDestroy(() => {
		ws.destroy();
		toast.destroy();
	});

	let isSidebarCollapsed = $state(false);
	let isSidebarMobileOpen = $state(false);
	let { children } = $props();
</script>

<div class="min-h-screen bg-bg">
	<div class="relative">
		<Sidebar bind:collapsed={isSidebarCollapsed} bind:mobileOpen={isSidebarMobileOpen} />
		<AppHeader
			collapsed={isSidebarCollapsed}
			onOpenSidebar={() => {
				if (window.innerWidth >= 1024) {
					isSidebarCollapsed = !isSidebarCollapsed;
				} else {
					isSidebarMobileOpen = true;
				}
			}}
		/>
		<main
			class={`relative px-4 pt-[calc(var(--spacing-topbar)+1rem)] pb-8 transition-[margin] duration-300 ease-in-out lg:px-6 lg:pt-[calc(var(--spacing-topbar)+1.5rem)] ${isSidebarCollapsed ? 'lg:ml-16' : 'lg:ml-sidebar'}`}
		>
			<div class="mx-auto w-full max-w-7xl">
				{@render children()}
			</div>
		</main>
	</div>
</div>

<Toast
	message={toast.current?.message ?? null}
	type={toast.current?.type ?? 'success'}
	onClose={toast.close}
/>
