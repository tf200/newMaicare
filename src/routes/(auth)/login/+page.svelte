<script lang="ts">
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Eye, EyeOff } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let isLoading = $state(false);
	let errorMessage = $state<string | null>(null);

	const auth = getAuthState();

	// The API answers with bare English texts; show the two common ones in the user's language.
	const friendlyError = (message: string) => {
		if (/invalid credentials/i.test(message)) return m.login_invalid_credentials();
		if (/too many attempts/i.test(message)) return m.login_too_many_attempts();
		return message;
	};

	async function handleSubmit(e: Event) {
		e.preventDefault();
		errorMessage = null;
		isLoading = true;
		try {
			if (!auth) {
				throw new Error(m.login_unavailable());
			}
			const data = await auth.authenticate({ email, password });
			if (data.requires_2fa) {
				// The account has two-factor login: the code is asked on its own page.
				// localizeHref adds the locale prefix that resolve() alone would drop.
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				await goto(localizeHref(resolve('/(auth)/2fa')));
				return;
			}
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(localizeHref(resolve('/(app)/dashboard')));
		} catch (error) {
			errorMessage = error instanceof Error ? friendlyError(error.message) : m.login_unavailable();
		} finally {
			isLoading = false;
		}
	}
</script>

<svelte:head>
	<title>{`${m.sign_in()} | MaiCare Solutions`}</title>
</svelte:head>

<div class="relative flex min-h-screen flex-col overflow-hidden bg-bg px-4 py-6">
	<div class="pointer-events-none absolute inset-0" aria-hidden="true">
		<div class="brand-orbit brand-orbit-left"></div>
		<div class="brand-orbit brand-orbit-right"></div>
	</div>

	<div class="relative z-20 flex justify-end">
		<LanguageSwitcher />
	</div>

	<main class="relative z-10 flex flex-1 items-center justify-center py-8">
		<div
			class="w-full max-w-sm rounded-card border border-border bg-surface p-6 shadow-card sm:p-8"
			in:fly={{ duration: 250, easing: cubicOut, y: 8 }}
		>
			<div class="mb-6 text-center">
				<!-- The logo has dark text: the white chip keeps it readable in dark mode. -->
				<div class="mb-5 inline-flex rounded-control bg-white px-3 py-2">
					<img
						src="/maicare-logo.svg"
						alt="MaiCare Solutions"
						class="h-12 w-48 object-contain"
						loading="eager"
					/>
				</div>
				<h1 class="text-page-title font-bold text-text">{m.welcome_back()}</h1>
				<p class="mt-1 text-sm text-text-muted">{m.enter_credentials()}</p>
			</div>

			<form onsubmit={handleSubmit} class="space-y-4">
				{#if errorMessage}
					<InlineErrorBanner title={m.login_failed_title()} message={errorMessage} />
				{/if}

				<Input
					label={m.email_address()}
					type="email"
					id="email"
					autocomplete="username"
					bind:value={email}
					placeholder={m.login_email_placeholder()}
					required
				/>

				<Input
					label={m.password()}
					type={showPassword ? 'text' : 'password'}
					id="password"
					autocomplete="current-password"
					bind:value={password}
					placeholder={m.login_password_placeholder()}
					class="pr-10"
					required
				>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute inset-y-0 right-2 flex items-center p-1 text-text-subtle transition-colors hover:text-text"
						aria-label={showPassword ? m.login_hide_password() : m.login_show_password()}
						aria-pressed={showPassword}
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" aria-hidden="true" />
						{:else}
							<Eye class="h-4 w-4" aria-hidden="true" />
						{/if}
					</button>
				</Input>

				<Button type="submit" size="lg" class="w-full" {isLoading}>
					{isLoading ? m.verifying() : m.sign_in()}
				</Button>

				<p class="text-xs text-text-muted">{m.login_forgot_password_hint()}</p>
			</form>

			<p class="mt-6 border-t border-border pt-4 text-center text-sm text-text-muted">
				{m.login_refer_client()}
				<!-- localizeHref(resolve()) is resolved; the rule does not see through localizeHref. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a href={localizeHref(resolve('/register'))} class="font-medium text-brand hover:underline">
					{m.client_registration()}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</p>
		</div>
	</main>
</div>

<style>
	.brand-orbit {
		position: absolute;
		width: min(38rem, 70vw);
		aspect-ratio: 1;
		opacity: 0.16;
		background-image: radial-gradient(circle, var(--color-secondary) 0 5px, transparent 6px);
		background-size: 44px 44px;
		mask-image: radial-gradient(circle, black 0 16%, transparent 66%);
	}

	.brand-orbit-left {
		bottom: -18rem;
		left: -16rem;
		transform: rotate(18deg);
	}

	.brand-orbit-right {
		top: -20rem;
		right: -15rem;
		transform: rotate(-12deg) scale(0.85);
	}

	@media (max-width: 640px) {
		.brand-orbit {
			opacity: 0.1;
			background-size: 34px 34px;
		}
	}
</style>
