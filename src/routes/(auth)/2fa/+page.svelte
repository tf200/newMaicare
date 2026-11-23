<script lang="ts">
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ShieldCheck } from 'lucide-svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import type { AuthContext } from '$lib/state/auth.svelte';
	import { localizeHref } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';

	const otpSlots = Array.from({ length: 6 });
	let otp = $state(['', '', '', '', '', '']);
	let isLoading = $state(false);
	let errorMessage = $state<string | null>(null);
	let otpRow = $state<HTMLDivElement>();

	const auth = getAuthState() as AuthContext;

	const otpInput = (index: number) =>
		otpRow?.querySelectorAll('input')[index] as HTMLInputElement | undefined;

	// Without the token from the login step there is nothing to verify (the page was opened directly
	// or the sign-in expired); the auth state says so in English.
	const friendlyError = (message: string) =>
		/temporary token/i.test(message) ? m.twofa_session_expired() : message;

	function handleInput(e: Event, index: number) {
		const input = e.target as HTMLInputElement;
		const value = input.value.replace(/\D/g, '');
		otp[index] = value.slice(0, 1);

		if (value && index < otp.length - 1) {
			otpInput(index + 1)?.focus();
		}
	}

	function handleKeyDown(e: KeyboardEvent, index: number) {
		const input = e.target as HTMLInputElement;
		if (e.key === 'Backspace' && !input.value && index > 0) {
			otpInput(index - 1)?.focus();
		}
	}

	function handlePaste(e: ClipboardEvent) {
		e.preventDefault();
		const paste = e.clipboardData?.getData('text') || '';
		const chars = paste.replace(/\D/g, '').slice(0, otp.length).split('');
		chars.forEach((char, i) => {
			otp[i] = char;
		});
		otpInput(Math.min(chars.length, otp.length - 1))?.focus();
	}

	async function handleVerify(e: Event) {
		e.preventDefault();
		errorMessage = null;
		const code = otp.join('');
		if (code.length !== otp.length) {
			errorMessage = m.twofa_enter_code();
			return;
		}
		isLoading = true;
		try {
			if (!auth) {
				throw new Error(m.login_unavailable());
			}
			await auth.verify2fa(code);
			// localizeHref adds the locale prefix that resolve() alone would drop.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(localizeHref(resolve('/(app)/dashboard')));
		} catch (error) {
			errorMessage = error instanceof Error ? friendlyError(error.message) : m.login_unavailable();
		} finally {
			isLoading = false;
		}
	}

	// The route guard keeps sending a half-finished sign-in back to this page, so going back to
	// the login page first drops the temporary sign-in.
	async function backToLogin() {
		await auth?.logout();
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(localizeHref(resolve('/(auth)/login')));
	}
</script>

<svelte:head>
	<title>{m.twofa_title()} | MaiCare</title>
</svelte:head>

<div class="flex min-h-screen flex-col bg-bg px-4 py-6">
	<div class="flex justify-end">
		<LanguageSwitcher />
	</div>

	<main class="flex flex-1 items-center justify-center py-8">
		<div
			class="w-full max-w-sm rounded-card border border-border bg-surface p-6 shadow-card sm:p-8"
			in:fly={{ duration: 250, easing: cubicOut, y: 8 }}
		>
			<div class="mb-6 text-center">
				<div
					class="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-control bg-brand/10 text-brand"
				>
					<ShieldCheck class="h-5 w-5" aria-hidden="true" />
				</div>
				<h1 class="text-page-title font-bold text-text">{m.twofa_title()}</h1>
				<p class="mt-1 text-sm text-text-muted">{m.twofa_subtitle()}</p>
			</div>

			<form class="space-y-4" onsubmit={handleVerify}>
				{#if errorMessage}
					<InlineErrorBanner title={m.twofa_failed_title()} message={errorMessage} />
				{/if}

				<div
					class="flex justify-between gap-2"
					role="group"
					aria-label={m.twofa_code_label()}
					bind:this={otpRow}
					onpaste={handlePaste}
				>
					{#each otpSlots, i (i)}
						<input
							type="text"
							inputmode="numeric"
							autocomplete={i === 0 ? 'one-time-code' : 'off'}
							maxlength="1"
							aria-label={m.twofa_digit_label({ n: i + 1 })}
							bind:value={otp[i]}
							oninput={(e) => handleInput(e, i)}
							onkeydown={(e) => handleKeyDown(e, i)}
							class="h-12 w-full min-w-0 rounded-control border border-border bg-surface text-center text-xl font-semibold text-text tabular-nums outline-hidden transition-[border-color,box-shadow] focus:border-brand focus:ring-2 focus:ring-brand/20"
						/>
					{/each}
				</div>

				<Button size="lg" class="w-full" type="submit" {isLoading}>
					{isLoading ? m.twofa_verifying() : m.twofa_verify()}
				</Button>
			</form>

			<p class="mt-6 border-t border-border pt-4 text-center text-sm">
				<button type="button" class="font-medium text-brand hover:underline" onclick={backToLogin}>
					{m.twofa_back_to_login()}
				</button>
			</p>
		</div>
	</main>
</div>
