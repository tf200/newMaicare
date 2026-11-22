<script lang="ts">
	import { Moon, PanelLeft, Sun, User, LogOut, Settings, AudioLines } from 'lucide-svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import DropdownMenu from '$lib/components/ui/DropdownMenu.svelte';
	import DropdownMenuItem from '$lib/components/ui/DropdownMenuItem.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getThemeState } from '$lib/state/theme.svelte';
	import { goto } from '$app/navigation';
	import { localizeHref } from '$lib/paraglide/runtime';
	import Breadcrumbs from '$lib/components/ui/Breadcrumbs.svelte';
	import { getBreadcrumbsState, type BreadcrumbItem } from '$lib/state/breadcrumbs.svelte';
	import { page } from '$app/state';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';

	interface Props {
		collapsed?: boolean;
		onOpenSidebar?: () => void;
	}

	let { collapsed = false, onOpenSidebar }: Props = $props();

	const auth = getAuthState();
	const theme = getThemeState();
	const breadcrumbsState = getBreadcrumbsState();

	const fallbackBreadcrumbs = $derived.by(() => {
		const segments = page.url.pathname.split('/').filter(Boolean);
		if (segments.length === 0) {
			return [{ label: m.breadcrumb_home(), href: '/dashboard' }, { label: m.dashboard() }];
		}

		const items: BreadcrumbItem[] = [{ label: m.breadcrumb_home(), href: '/dashboard' }];
		let currentPath = '';

		for (let i = 0; i < segments.length; i++) {
			const segment = segments[i];
			if (segment.length === 36 && segment.includes('-')) {
				currentPath += `/${segment}`;
				items.push({ label: 'Detail' });
				continue;
			}
			currentPath += `/${segment}`;
			const label = segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');

			items.push({
				label,
				...(i === segments.length - 1 ? {} : { href: currentPath })
			});
		}
		return items;
	});

	const activeBreadcrumbs = $derived(
		breadcrumbsState.items.length > 0 ? breadcrumbsState.items : fallbackBreadcrumbs
	);

	const handleLogout = async () => {
		await auth.logout();
		// localizeHref adds the locale prefix that resolve() alone would drop.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(localizeHref('/login'));
	};

	const displayName = $derived.by(() => {
		const user = auth.user;
		if (!user) return '';
		return [user.first_name, user.last_name].filter(Boolean).join(' ');
	});

	const displaySubtitle = $derived.by(() => auth.user?.email ?? m.admin());

	const displayInitials = $derived.by(() => {
		const user = auth.user;
		if (!user) return 'MC';
		const nameParts = [user.first_name, user.last_name].filter(Boolean);
		if (nameParts.length > 0) {
			return nameParts
				.map((part) => part.trim()[0])
				.filter(Boolean)
				.join('')
				.slice(0, 2)
				.toUpperCase();
		}
		return user.email?.slice(0, 2).toUpperCase() ?? 'MC';
	});

	// Docked to the top, next to the sidebar: 52px (h-topbar), white with a bottom border.
	const headerBase =
		'fixed top-0 right-0 left-0 z-30 flex h-topbar items-center border-b border-border bg-surface px-4 transition-[left] duration-300 ease-in-out motion-reduce:transition-none lg:px-6';
	const headerOffset = () => (collapsed ? 'lg:left-16' : 'lg:left-sidebar');
	const iconButton =
		'inline-flex h-8 w-8 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none motion-reduce:transition-none';
</script>

<header class="{headerBase} {headerOffset()}">
	<div class="flex w-full items-center justify-between">
		<div class="flex min-w-0 items-center gap-3">
			<button
				onclick={() => onOpenSidebar?.()}
				class={iconButton}
				aria-label={m.toggle_navigation()}
			>
				<PanelLeft class="h-4 w-4" />
			</button>
			<div class="hidden min-w-0 sm:block">
				<Breadcrumbs items={activeBreadcrumbs} />
			</div>
		</div>

		<div class="flex shrink-0 items-center gap-2 sm:gap-3">
			<div class="flex items-center gap-1 sm:gap-2">
				<button class={iconButton} aria-label={m.toggle_theme()} onclick={theme.toggle}>
					{#if theme.isDark}
						<Sun class="h-4 w-4" />
					{:else}
						<Moon class="h-4 w-4" />
					{/if}
				</button>
				<LanguageSwitcher />

				<DropdownMenu align="right" width="w-64" ariaLabel={m.profile()} class="rounded-full">
					{#snippet trigger()}
						<div
							class="group flex items-center gap-2 rounded-control py-0.5 pr-2 pl-0.5 transition-colors hover:bg-bg motion-reduce:transition-none"
						>
							<div
								class="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white"
							>
								{displayInitials}
							</div>
							<div class="hidden flex-col items-start text-left sm:flex">
								<span class="text-xs leading-none font-semibold text-text"
									>{displayName || m.dashboard()}</span
								>
								<span class="mt-0.5 text-[11px] text-text-muted">{displaySubtitle}</span>
							</div>
						</div>
					{/snippet}

					{#snippet content()}
						<div class="mb-1 border-b border-border/50 px-3 py-2">
							<p class="text-xs font-semibold text-text">{displayName || m.dashboard()}</p>
							<p class="truncate text-xs text-text-muted">{displaySubtitle}</p>
						</div>
						<DropdownMenuItem
							label="User Preferences"
							icon={User}
							href={localizeHref('/settings')}
						/>
						<PermissionGuard permission={PERMISSIONS.SETTINGS.VIEW}>
							<DropdownMenuItem
								label={m.settings()}
								icon={Settings}
								href={localizeHref('/settings/system')}
							/>
						</PermissionGuard>
						<PermissionGuard permission={PERMISSIONS.VOICE_AGENT.SETTINGS_VIEW}>
							<DropdownMenuItem
								label={m.voice_agent_page_title()}
								icon={AudioLines}
								href={localizeHref('/settings/voice-agent')}
							/>
						</PermissionGuard>
						<div class="my-1 h-px bg-border/50"></div>
						<DropdownMenuItem
							label={m.logout()}
							icon={LogOut}
							variant="destructive"
							onclick={handleLogout}
						/>
					{/snippet}
				</DropdownMenu>
			</div>
		</div>
	</div>
</header>
