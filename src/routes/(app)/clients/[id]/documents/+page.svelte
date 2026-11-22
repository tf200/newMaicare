<!--
	Appointment card tab. A section index on the left and every section in one card on the
	right. Sections are edited one at a time; saving sends the whole card with that section changed.
-->
<script lang="ts">
	import { tick } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { Download, Pencil } from 'lucide-svelte';
	import {
		generateClientAppointmentCardDocument,
		upsertClientAppointmentCard
	} from '$lib/api/clients';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type { AppointmentCardSections } from '$lib/types/api';
	import { formatOverviewDate } from '../_components/overview-date';
	import type { AppointmentCardDocument, AppointmentCardLoadResult } from './+page';

	type SectionKey = keyof AppointmentCardSections;

	let { data } = $props<{
		data: {
			appointmentCardData: Promise<AppointmentCardLoadResult>;
			clientName?: string;
		};
	}>();

	const clientId = $derived(page.params.id ?? '');
	const appointmentCardDataPromise = $derived(data.appointmentCardData);
	const toast = getToastState();
	const auth = getAuthState();
	const canEdit = $derived(auth.hasPermission(PERMISSIONS.APPOINTMENT_CARD.UPDATE));
	const canDownload = $derived(auth.hasPermission(PERMISSIONS.APPOINTMENT_CARD.GENERATE_DOCUMENT));

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.clients(), href: '/clients' },
			{
				label: data.clientName ?? m.breadcrumb_client_detail(),
				href: `/clients/${page.params.id}`
			},
			{ label: m.appointment_card() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	// Same order as the generated PDF.
	const sections: { key: SectionKey; title: () => string; hint: () => string }[] = [
		{ key: 'general_information', title: m.general_information, hint: m.general_information_desc },
		{ key: 'important_contacts', title: m.important_contacts, hint: m.important_contacts_desc },
		{ key: 'household_info', title: m.household_info, hint: m.household_info_desc },
		{
			key: 'organization_agreements',
			title: m.organization_agreements,
			hint: m.organization_agreements_desc
		},
		{
			key: 'youth_officer_agreements',
			title: m.youth_officer_agreements,
			hint: m.youth_officer_agreements_desc
		},
		{
			key: 'treatment_agreements',
			title: m.treatment_agreements,
			hint: m.treatment_agreements_desc
		},
		{ key: 'smoking_rules', title: m.smoking_rules, hint: m.smoking_rules_desc },
		{ key: 'work', title: m.work_section, hint: m.work_section_desc },
		{ key: 'school_internship', title: m.school_internship, hint: m.school_internship_desc },
		{ key: 'travel', title: m.travel, hint: m.travel_desc },
		{ key: 'leave', title: m.leave, hint: m.leave_desc }
	];

	let editingKey = $state<SectionKey | null>(null);
	let draft = $state('');
	let isSaving = $state(false);
	let isDownloading = $state(false);
	let saveError = $state<string | null>(null);

	const parseLines = (value: string) =>
		value
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);

	const toSections = (card: AppointmentCardDocument): AppointmentCardSections => ({
		general_information: card.general_information,
		important_contacts: card.important_contacts,
		household_info: card.household_info,
		organization_agreements: card.organization_agreements,
		youth_officer_agreements: card.youth_officer_agreements,
		treatment_agreements: card.treatment_agreements,
		smoking_rules: card.smoking_rules,
		work: card.work,
		school_internship: card.school_internship,
		travel: card.travel,
		leave: card.leave
	});

	const startEditing = (card: AppointmentCardDocument, key: SectionKey) => {
		draft = card[key].join('\n');
		saveError = null;
		editingKey = key;
		void tick().then(() =>
			document.querySelector<HTMLTextAreaElement>(`#card-${key} textarea`)?.focus()
		);
	};

	const cancelEditing = () => {
		editingKey = null;
		saveError = null;
	};

	const saveSection = async (card: AppointmentCardDocument, key: SectionKey, title: string) => {
		isSaving = true;
		saveError = null;
		try {
			await upsertClientAppointmentCard(clientId, {
				...toSections(card),
				[key]: parseLines(draft)
			});
			await invalidate(`app:client:${clientId}:appointment-card`);
			editingKey = null;
			toast.success(m.appointment_card_section_saved({ section: title }));
		} catch (error) {
			saveError = error instanceof Error ? error.message : m.failed_save_appointment_card();
		} finally {
			isSaving = false;
		}
	};

	const scrollToSection = (key: SectionKey) => {
		const element = document.getElementById(`card-${key}`);
		element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		element?.focus({ preventScroll: true });
	};

	const getFilenameFromHeader = (contentDisposition: string | null) => {
		if (!contentDisposition) return 'appointment_card.pdf';
		const utfMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
		if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1]);
		const basicMatch = contentDisposition.match(/filename="([^"]+)"/i);
		if (basicMatch?.[1]) return basicMatch[1];
		return 'appointment_card.pdf';
	};

	const downloadPdf = async () => {
		isDownloading = true;
		try {
			const response = await generateClientAppointmentCardDocument(clientId);
			const filename = getFilenameFromHeader(response.headers.get('content-disposition'));
			const objectUrl = URL.createObjectURL(response.blob);
			const anchor = document.createElement('a');
			anchor.href = objectUrl;
			anchor.download = filename;
			document.body.append(anchor);
			anchor.click();
			anchor.remove();
			URL.revokeObjectURL(objectUrl);
			toast.success(m.appointment_card_downloaded({ filename }));
		} catch (error) {
			toast.error(error instanceof Error ? error.message : m.failed_download_appointment_card());
		} finally {
			isDownloading = false;
		}
	};
</script>

<svelte:head>
	<title>{m.appointment_card()} | MaiCare</title>
</svelte:head>

<section class="space-y-6 pb-12">
	{#await appointmentCardDataPromise}
		<div class="h-10 w-80 animate-pulse rounded bg-border/70"></div>
		<div class="h-96 animate-pulse rounded-card border border-border bg-surface"></div>
	{:then appointmentCardData}
		{@const card = appointmentCardData.appointmentCard}
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="min-w-0">
				<h2 class="text-base font-semibold text-text">{m.appointment_card()}</h2>
				<p class="text-sm text-text-muted">
					{m.appointment_card_description()}
					{card.updated_at
						? m.appointment_card_updated_on({
								date: formatOverviewDate(card.updated_at, getLocale(), m.not_available_short())
							})
						: m.appointment_card_not_created()}
				</p>
			</div>
			{#if canDownload}
				<Button variant="secondary" size="sm" isLoading={isDownloading} onclick={downloadPdf}>
					<Download class="h-4 w-4" aria-hidden="true" />
					{m.download_pdf()}
				</Button>
			{/if}
		</div>

		{#if appointmentCardData.loadError}
			<InlineErrorBanner
				message={appointmentCardData.loadError}
				onRetry={() => invalidate(`app:client:${clientId}:appointment-card`)}
			/>
		{/if}

		<div class="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
			<nav class="sticky top-4 hidden lg:block" aria-label={m.appointment_card_sections()}>
				<ul class="space-y-0.5 text-sm">
					{#each sections as section (section.key)}
						{@const count = card[section.key].length}
						<li>
							<button
								type="button"
								onclick={() => scrollToSection(section.key)}
								class="flex w-full items-center justify-between gap-2 rounded-control px-3 py-1.5 text-left text-text-muted transition-colors hover:bg-surface hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
							>
								<span class="truncate">{section.title()}</span>
								<span class="text-xs tabular-nums {count ? '' : 'text-text-subtle'}"
									>{count || '–'}</span
								>
							</button>
						</li>
					{/each}
				</ul>
			</nav>

			<Card padding="none">
				<div class="divide-y divide-border/60">
					{#each sections as section (section.key)}
						{@const items = card[section.key]}
						{@const title = section.title()}
						{@const isEditing = editingKey === section.key}
						<section
							id="card-{section.key}"
							tabindex="-1"
							class="scroll-mt-4 px-5 py-4 focus:outline-none"
							aria-labelledby="card-{section.key}-title"
						>
							<div class="mb-1.5 flex items-center justify-between gap-3">
								<h3 id="card-{section.key}-title" class="text-sm font-semibold text-text">
									{title}
								</h3>
								{#if canEdit && !isEditing}
									<button
										type="button"
										onclick={() => startEditing(card, section.key)}
										disabled={editingKey !== null}
										class="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
										aria-label={m.edit_section({ section: title })}
										title={m.edit_section({ section: title })}
									>
										<Pencil class="h-3.5 w-3.5" aria-hidden="true" />
									</button>
								{/if}
							</div>

							{#if isEditing}
								<div class="space-y-2">
									<p class="text-xs text-text-muted">
										{section.hint()}
										{m.one_line_per_bullet()}.
									</p>
									<Textarea
										bind:value={draft}
										rows={Math.max(4, items.length + 2)}
										aria-label={title}
										error={saveError ?? undefined}
									/>
									<div class="flex justify-end gap-2">
										<Button variant="ghost" size="sm" onclick={cancelEditing} disabled={isSaving}
											>{m.cancel()}</Button
										>
										<Button
											size="sm"
											isLoading={isSaving}
											onclick={() => saveSection(card, section.key, title)}>{m.save()}</Button
										>
									</div>
								</div>
							{:else if items.length > 0}
								<ul class="list-disc space-y-1 pl-5 text-sm text-text marker:text-text-subtle">
									{#each items as item, index (`${section.key}-${index}`)}
										<li class="break-words">{item}</li>
									{/each}
								</ul>
							{:else}
								<p class="text-sm text-text-subtle">{m.no_info_added()}</p>
							{/if}
						</section>
					{/each}
				</div>
			</Card>
		</div>
	{/await}
</section>
