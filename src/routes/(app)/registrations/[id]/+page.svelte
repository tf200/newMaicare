<script lang="ts">
	import {
		CheckCircle2,
		ClipboardCheck,
		Download,
		FileText,
		PenLine,
		Plus,
		ShieldAlert
	} from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type {
		GetRegistrationFormResponse,
		ClientGender,
		EducationLevel,
		FormStatus,
		RegistrationDocument,
		RegistrationDocumentType
	} from '$lib/types/api';
	import { updateRegistrationDocument } from '$lib/api/registration';
	import { AttachmentService } from '$lib/api/attachments';
	import ProcessRegistrationForm from '$lib/components/forms/ProcessRegistrationForm.svelte';
	import CreateIntakeWizard from '$lib/components/intake/CreateIntakeWizard.svelte';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import RegistrationEditForm from './_components/RegistrationEditForm.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const toast = getToastState();
	let showProcessForm = $state(false);
	let showIntakeWizard = $state(false);
	let intakeRegistration = $state.raw<GetRegistrationFormResponse | null>(null);
	let editFormRef = $state<ReturnType<typeof RegistrationEditForm>>();

	const auth = getAuthState();
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.REGISTRATION_FORM.UPDATE));
	const canViewIntake = $derived(auth.hasPermission(PERMISSIONS.INTAKE_FORM.VIEW));
	const canCreateIntake = $derived(auth.hasPermission(PERMISSIONS.INTAKE_FORM.CREATE));

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		const base = [
			{ label: m.breadcrumb_home(), href: resolve('/(app)/dashboard') },
			{ label: m.registrations(), href: resolve('/(app)/registrations') }
		];
		breadcrumbs.items = [...base, { label: m.breadcrumb_registration_detail() }];
		data.registrationData.then((result) => {
			const r = result.registration;
			if (r) {
				breadcrumbs.items = [
					...base,
					{ label: [r.client_first_name, r.client_last_name].filter(Boolean).join(' ') }
				];
			}
		});
		return () => {
			breadcrumbs.items = [];
		};
	});

	let isEditing = $state(false);
	let downloadingDocumentId = $state<string | null>(null);
	let uploadingDocumentKey = $state<string | null>(null);
	let documentUploadProgress = $state<Record<string, number>>({});
	let documentUploadErrors = $state<Record<string, string | null>>({});
	let documentInputResetKeys = $state<Record<string, number>>({});

	const allowedRegistrationDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png'] as const;
	const maxRegistrationDocumentSize = 20 * 1024 * 1024;
	const registrationDocumentAccept = allowedRegistrationDocumentTypes.join(',');

	async function refreshRegistrationResources() {
		await Promise.all([
			invalidate('app:registrations:detail'),
			invalidate('app:registrations:list'),
			invalidate('app:registrations:stats')
		]);
	}

	async function handleRegistrationUpdated() {
		toast.success(m.registration_updated_successfully());
		try {
			await refreshRegistrationResources();
		} catch (error) {
			console.error('Failed to refresh after updating registration:', error);
		}
	}

	function handleEditingChange(editing: boolean) {
		isEditing = editing;
	}

	function startIntake(registration: GetRegistrationFormResponse) {
		intakeRegistration = registration;
		showIntakeWizard = true;
	}

	async function refreshAfterIntakeCreated() {
		await Promise.all([
			invalidate('app:registrations:detail'),
			invalidate('app:intakes:list'),
			invalidate('app:intakes:stats')
		]);
	}

	async function retryRegistrationDetail() {
		await invalidate('app:registrations:detail');
	}

	const resolveLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');

	const formatDay = (value: string | null | undefined) => {
		if (!value) return '';
		const parsed = Date.parse(value);
		if (Number.isNaN(parsed)) return '';
		return new Intl.DateTimeFormat(resolveLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).format(parsed);
	};

	const formatMoment = (value: string | null | undefined) => {
		if (!value) return '';
		const parsed = Date.parse(value);
		if (Number.isNaN(parsed)) return '';
		return new Intl.DateTimeFormat(resolveLocale(), {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		}).format(parsed);
	};

	const ageFrom = (dob: string | null | undefined): number | null => {
		if (!dob) return null;
		const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
		if (!match) return null;
		const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
		const today = new Intl.DateTimeFormat('en-CA').format(Date.now()).split('-').map(Number);
		let age = today[0] - year;
		if (today[1] < month || (today[1] === month && today[2] < day)) age--;
		return age >= 0 ? age : null;
	};

	const capitalize = (value: string | null | undefined) =>
		value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

	const joinName = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' ');

	const statusMeta: Record<FormStatus, { label: () => string; tone: BadgeTone }> = {
		pending: { label: () => m.registration_waiting_review(), tone: 'warning' },
		processed: { label: () => m.processed(), tone: 'success' },
		rejected: { label: () => m.rejected(), tone: 'error' }
	};

	const genderLabels: Record<ClientGender, () => string> = {
		male: m.male,
		female: m.female,
		other: m.other,
		unknown: m.unknown
	};

	const educationLabels: Record<EducationLevel, () => string> = {
		primary: m.education_primary,
		secondary: m.education_secondary,
		higher: m.education_higher,
		none: m.education_none
	};

	function getRiskFactors(registration: GetRegistrationFormResponse) {
		return [
			{ label: m.aggressive_behavior(), value: registration.risk_aggressive_behavior },
			{ label: m.suicidal_selfharm(), value: registration.risk_suicidal_selfharm },
			{ label: m.substance_abuse(), value: registration.risk_substance_abuse },
			{ label: m.psychiatric_issues(), value: registration.risk_psychiatric_issues },
			{ label: m.criminal_history(), value: registration.risk_criminal_history },
			{ label: m.flight_behavior(), value: registration.risk_flight_behavior },
			{ label: m.weapon_possession(), value: registration.risk_weapon_possession },
			{ label: m.sexual_behavior(), value: registration.risk_sexual_behavior },
			{ label: m.day_night_rhythm(), value: registration.risk_day_night_rhythm },
			{
				label:
					registration.risk_other && registration.risk_other_description
						? `${m.other()}: ${registration.risk_other_description}`
						: m.other(),
				value: registration.risk_other
			}
		];
	}

	function getCareOptions(registration: GetRegistrationFormResponse) {
		return [
			{ label: m.protected_living(), active: registration.care_protected_living },
			{
				label: m.assisted_independent_living(),
				active: registration.care_assisted_independent_living
			},
			{ label: m.room_training_center(), active: registration.care_room_training_center },
			{ label: m.ambulatory_guidance(), active: registration.care_ambulatory_guidance }
		]
			.filter((option) => option.active)
			.map((option) => option.label);
	}

	const admissionLabel = (type: string | null | undefined) =>
		type === 'crisis_admission'
			? m.crisis_admission()
			: type === 'regular_placement'
				? m.regular_placement()
				: '';

	type Fact = { label: string; value: string; href?: string; sub?: string };

	const clientFacts = (r: GetRegistrationFormResponse): Fact[] => {
		const age = ageFrom(r.client_date_of_birth);
		const street = joinName(
			r.client_street,
			`${r.client_house_number ?? ''}${r.client_house_number_addition ?? ''}`
		);
		const city = joinName(r.client_postal_code, r.client_city);
		return [
			{
				label: m.date_of_birth(),
				value: formatDay(r.client_date_of_birth),
				sub: age === null ? undefined : m.age_years({ age: String(age) })
			},
			{ label: m.gender(), value: genderLabels[r.client_gender]?.() ?? '' },
			{ label: m.bsn(), value: r.client_bsn_number ?? '' },
			{ label: m.nationality(), value: r.client_nationality ?? '' },
			{ label: m.address(), value: [street, city].filter(Boolean).join(', ') },
			{
				label: m.phone(),
				value: r.client_phone_number ?? '',
				href: r.client_phone_number ? `tel:${r.client_phone_number}` : undefined
			},
			{
				label: m.email(),
				value: r.client_email ?? '',
				href: r.client_email ? `mailto:${r.client_email}` : undefined
			}
		];
	};

	const schoolWorkFacts = (r: GetRegistrationFormResponse): Fact[] => {
		const education = r.education;
		const work = r.work;
		return [
			{
				label: m.registration_education(),
				value: education?.level ? (educationLabels[education.level]?.() ?? '') : '',
				sub:
					[education?.institution, education?.currently_enrolled ? m.registration_enrolled() : null]
						.filter(Boolean)
						.join(' · ') || undefined
			},
			{
				label: m.registration_work(),
				value: work?.currently_employed ? m.registration_employed() : m.registration_not_employed(),
				sub:
					[work?.current_position, work?.current_employer].filter(Boolean).join(' · ') || undefined
			}
		];
	};

	const referrerFacts = (r: GetRegistrationFormResponse): Fact[] => [
		{
			label: m.name(),
			value: joinName(r.referrer_first_name, r.referrer_last_name),
			sub: [r.referrer_job_title, r.referrer_organization].filter(Boolean).join(' · ') || undefined
		},
		{
			label: m.phone(),
			value: r.referrer_phone_number ?? '',
			href: r.referrer_phone_number ? `tel:${r.referrer_phone_number}` : undefined
		},
		{
			label: m.email(),
			value: r.referrer_email ?? '',
			href: r.referrer_email ? `mailto:${r.referrer_email}` : undefined
		}
	];

	type Guardian = { name: string; relationship: string; phone: string; email: string };
	const guardians = (r: GetRegistrationFormResponse): Guardian[] =>
		[
			{
				name: joinName(r.guardian1_first_name, r.guardian1_last_name),
				relationship: capitalize(r.guardian1_relationship),
				phone: r.guardian1_phone_number ?? '',
				email: r.guardian1_email ?? ''
			},
			{
				name: joinName(r.guardian2_first_name, r.guardian2_last_name),
				relationship: capitalize(r.guardian2_relationship),
				phone: r.guardian2_phone_number ?? '',
				email: r.guardian2_email ?? ''
			}
		].filter((g) => g.name || g.phone || g.email);

	const intakeFacts = (r: GetRegistrationFormResponse): Fact[] => [
		{ label: m.registration_intake_on(), value: formatMoment(r.intake_appointment_date) },
		{ label: m.location(), value: r.intake_appointment_location ?? '' },
		{ label: m.admission_type(), value: admissionLabel(r.admission_type) },
		{ label: m.processed_by(), value: r.processed_by_employee_name ?? '' }
	];

	type RegistrationDocumentValue = RegistrationDocument | string | null | undefined;
	type DisplayDocument = {
		key: string;
		label: string;
		documentType: RegistrationDocumentType;
		document: RegistrationDocument | null;
		legacyId: string | null;
	};

	function getDocumentId(value: RegistrationDocumentValue): string | null {
		if (typeof value === 'string') return value;
		return value?.id ?? null;
	}

	function getDocument(value: RegistrationDocumentValue): RegistrationDocument | null {
		return typeof value === 'object' && value ? value : null;
	}

	function getRegistrationDocuments(registration: GetRegistrationFormResponse): DisplayDocument[] {
		return [
			{
				key: 'referral',
				label: m.referral_document(),
				documentType: 'document_referral' as const,
				value: registration.document_referral
			},
			{
				key: 'education',
				label: m.education_report(),
				documentType: 'document_education_report' as const,
				value: registration.document_education_report
			},
			{
				key: 'action',
				label: m.action_plan(),
				documentType: 'document_action_plan' as const,
				value: registration.document_action_plan
			},
			{
				key: 'psychiatric',
				label: m.psychiatric_report(),
				documentType: 'document_psychiatric_report' as const,
				value: registration.document_psychiatric_report
			},
			{
				key: 'diagnosis',
				label: m.diagnosis_info(),
				documentType: 'document_diagnosis' as const,
				value: registration.document_diagnosis
			},
			{
				key: 'safety',
				label: m.safety_plan(),
				documentType: 'document_safety_plan' as const,
				value: registration.document_safety_plan
			},
			{
				key: 'identity',
				label: m.id_copy(),
				documentType: 'document_id_copy' as const,
				value: registration.document_id_copy
			}
		].map(({ key, label, documentType, value }) => ({
			key,
			label,
			documentType,
			document: getDocument(value),
			legacyId: getDocumentId(value)
		}));
	}

	function validateRegistrationDocument(file: File): string | null {
		if (
			!allowedRegistrationDocumentTypes.includes(
				file.type as (typeof allowedRegistrationDocumentTypes)[number]
			)
		) {
			return m.invalid_document_type();
		}

		if (file.size > maxRegistrationDocumentSize) {
			return m.document_too_large();
		}

		return null;
	}

	async function replaceRegistrationDocument(
		registrationId: string,
		document: DisplayDocument,
		file: File
	) {
		if (uploadingDocumentKey) return;

		const validationError = validateRegistrationDocument(file);
		if (validationError) {
			documentUploadErrors = { ...documentUploadErrors, [document.key]: validationError };
			return;
		}

		uploadingDocumentKey = document.key;
		documentUploadProgress = { ...documentUploadProgress, [document.key]: 0 };
		documentUploadErrors = { ...documentUploadErrors, [document.key]: null };

		try {
			const initData = await AttachmentService.initUpload({
				filename: file.name,
				content_type: file.type,
				size: file.size
			});

			await AttachmentService.uploadToStorage(initData.upload_url, file, (progress) => {
				documentUploadProgress = { ...documentUploadProgress, [document.key]: progress };
			});

			await updateRegistrationDocument(registrationId, {
				document_type: document.documentType,
				file_id: initData.file_id
			});

			toast.success(m.document_replaced());
			documentInputResetKeys = {
				...documentInputResetKeys,
				[document.key]: (documentInputResetKeys[document.key] ?? 0) + 1
			};
			try {
				await invalidate('app:registrations:detail');
			} catch (error) {
				console.error('Failed to refresh after replacing registration document:', error);
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : m.failed_replace_document();
			documentUploadErrors = { ...documentUploadErrors, [document.key]: message };
			toast.error(message);
		} finally {
			uploadingDocumentKey = null;
			documentUploadProgress = { ...documentUploadProgress, [document.key]: 0 };
		}
	}

	function handleRegistrationDocumentSelect(
		registrationId: string,
		document: DisplayDocument,
		event: Event
	) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		void replaceRegistrationDocument(registrationId, document, file);
	}

	function openRegistrationDocumentPicker(documentKey: string) {
		if (uploadingDocumentKey) return;
		globalThis.document.getElementById(`registration-document-${documentKey}`)?.click();
	}

	function formatFileSize(bytes: number): string {
		if (bytes < 1024) return `${bytes} B`;
		if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}

	async function downloadDocument(documentId: string) {
		if (downloadingDocumentId) return;

		downloadingDocumentId = documentId;
		try {
			const attachment = await AttachmentService.getAttachment(documentId);
			if (!attachment.file_url) {
				throw new Error(m.failed_download_file());
			}

			window.open(attachment.file_url, '_blank', 'noopener,noreferrer');
		} catch (error) {
			toast.error(error instanceof Error ? error.message : m.failed_download_file());
		} finally {
			downloadingDocumentId = null;
		}
	}
</script>

<svelte:head>
	<title>{m.breadcrumb_registration_detail()} | MaiCare</title>
</svelte:head>

{#snippet facts(rows: Fact[])}
	<dl class="divide-y divide-border/60">
		{#each rows as row (row.label)}
			<div class="grid gap-0.5 px-5 py-2.5 text-sm sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
				<dt class="text-text-muted">{row.label}</dt>
				<dd class="min-w-0 break-words">
					{#if row.value && row.href}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- mailto/tel links -->
						<a
							href={row.href}
							class="text-brand hover:underline focus-visible:underline focus-visible:outline-none"
							>{row.value}</a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{:else if row.value}
						<span class="text-text">{row.value}</span>
					{:else}
						<span class="text-text-subtle">{m.not_set()}</span>
					{/if}
					{#if row.sub}<p class="text-text-muted">{row.sub}</p>{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet prose(label: string, text: string | null | undefined)}
	<div>
		<h3 class="text-sm text-text-muted">{label}</h3>
		{#if text}
			<p class="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-text">{text}</p>
		{:else}
			<p class="mt-1 text-sm text-text-subtle">{m.not_set()}</p>
		{/if}
	</div>
{/snippet}

<section class="space-y-6 pb-12">
	{#await data.registrationData}
		<div class="space-y-2" aria-busy="true">
			<div class="h-7 w-64 max-w-full animate-pulse rounded bg-border/70"></div>
			<div class="h-4 w-96 max-w-full animate-pulse rounded bg-border/70"></div>
		</div>
		<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
			<div class="h-[480px] animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-[360px] animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then registrationResult}
		{#if registrationResult.loadError || !registrationResult.registration}
			<InlineErrorBanner
				title={m.failed()}
				message={registrationResult.loadError ?? m.failed_load_registration()}
				actionLabel={m.retry()}
				onRetry={retryRegistrationDetail}
			/>
		{:else}
			{@const registration = registrationResult.registration}
			{@const status = statusMeta[registration.form_status] ?? statusMeta.pending}
			{@const risks = getRiskFactors(registration)}
			{@const marked = risks.filter((risk) => risk.value)}
			{@const unmarked = risks.filter((risk) => !risk.value)}
			{@const careOptions = getCareOptions(registration)}
			{@const documents = getRegistrationDocuments(registration)}
			{@const uploadedCount = documents.filter((doc) => doc.legacyId).length}
			{@const registered = formatDay(registration.submitted_at || registration.created_at)}
			{@const referrerName = joinName(
				registration.referrer_first_name,
				registration.referrer_last_name
			)}

			<ProcessRegistrationForm
				bind:open={showProcessForm}
				registrationId={registration.id}
				onProcessed={refreshRegistrationResources}
			/>

			{#if !isEditing}
				<header class="flex flex-wrap items-start justify-between gap-3">
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<h1 class="text-xl font-semibold text-text">
								{joinName(registration.client_first_name, registration.client_last_name)}
							</h1>
							<Badge tone={status.tone} dot>{status.label()}</Badge>
							{#if marked.length > 0}
								<Badge tone="error">{m.registration_risk_count({ count: marked.length })}</Badge>
							{/if}
						</div>
						<p class="mt-0.5 text-sm text-text-muted">
							{[
								registered ? m.registration_registered_on({ date: registered }) : '',
								referrerName
									? m.registration_referred_by({
											name: [referrerName, registration.referrer_organization]
												.filter(Boolean)
												.join(', ')
										})
									: ''
							]
								.filter(Boolean)
								.join(' · ')}
						</p>
					</div>
					<div class="flex flex-wrap gap-2">
						{#if canUpdate}
							<Button variant="secondary" size="sm" onclick={() => editFormRef?.startEditing()}>
								<PenLine class="h-4 w-4" aria-hidden="true" />
								{m.edit_registration()}
							</Button>
						{/if}
						{#if registration.form_status === 'pending'}
							{#if canUpdate}
								<Button size="sm" onclick={() => (showProcessForm = true)}>
									{m.process_application()}
								</Button>
							{/if}
						{:else if registration.intake_form_id}
							{#if canViewIntake}
								<a
									href={resolve('/(app)/intakes/[id]', { id: registration.intake_form_id })}
									class="inline-flex h-8 items-center justify-center gap-2 rounded-control bg-btn-primary-bg px-3 text-xs font-semibold text-btn-primary-text shadow-sm hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
								>
									<ClipboardCheck class="h-4 w-4" aria-hidden="true" />
									{m.view_intake()}
								</a>
							{/if}
						{:else if registration.form_status === 'processed' && canCreateIntake}
							<Button size="sm" onclick={() => startIntake(registration)}>
								<ClipboardCheck class="h-4 w-4" aria-hidden="true" />
								{m.start_intake()}
							</Button>
						{/if}
					</div>
				</header>
			{/if}

			{#key registration.id}
				<RegistrationEditForm
					bind:this={editFormRef}
					{registration}
					onUpdated={handleRegistrationUpdated}
					onEditingChange={handleEditingChange}
				/>
			{/key}

			{#if !isEditing}
				<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
					<div class="min-w-0 space-y-6">
						{#if registration.form_status === 'processed'}
							<Card title={m.registration_intake_card()} padding="none">
								{#snippet actions()}
									{#if registration.intake_appointment_date}
										<Badge tone="success" dot>{m.intake_scheduled()}</Badge>
									{:else}
										<Badge tone="warning" dot>{m.registration_waiting_date()}</Badge>
									{/if}
								{/snippet}
								{#if registration.intake_appointment_date}
									{@render facts(intakeFacts(registration))}
								{:else}
									{@render facts(intakeFacts(registration).slice(1))}
									{#if registration.intake_options && registration.intake_options.length > 0}
										<div class="border-t border-border/60 px-5 py-3">
											<h3 class="text-sm text-text-muted">{m.proposed_dates()}</h3>
											<ul class="mt-1 space-y-0.5 text-sm text-text">
												{#each registration.intake_options as option (option)}
													<li>{formatMoment(option)}</li>
												{/each}
											</ul>
											<p class="mt-2 text-sm text-text-muted">{m.intake_selection_note()}</p>
										</div>
									{/if}
								{/if}
							</Card>
						{:else if registration.form_status === 'rejected' && registration.rejection_reason}
							<Card title={m.rejected()}>
								{@render prose(m.registration_rejection_reason(), registration.rejection_reason)}
							</Card>
						{/if}

						<Card title={m.registration_application()}>
							<div class="space-y-5">
								<div>
									<h3 class="text-sm text-text-muted">{m.registration_care_asked()}</h3>
									{#if careOptions.length > 0}
										<div class="mt-1.5 flex flex-wrap gap-1.5">
											{#each careOptions as option (option)}<Badge>{option}</Badge>{/each}
										</div>
									{:else}
										<p class="mt-1 text-sm text-text-subtle">{m.not_set()}</p>
									{/if}
								</div>
								{@render prose(m.registration_reason(), registration.application_reason)}
								<div>
									<h3 class="text-sm text-text-muted">{m.registration_goals()}</h3>
									{#if registration.client_goals && registration.client_goals.length > 0}
										<ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm text-text">
											{#each registration.client_goals as goal, i (i)}<li>{goal}</li>{/each}
										</ul>
									{:else}
										<p class="mt-1 text-sm text-text-subtle">{m.not_set()}</p>
									{/if}
								</div>

								<div
									class="rounded-lg border p-3 {marked.length > 0
										? 'border-warning/30 bg-warning/5'
										: 'border-border bg-bg/40'}"
								>
									<p
										class="flex items-center gap-1.5 text-sm font-medium {marked.length > 0
											? 'text-warning-strong'
											: 'text-text'}"
									>
										<ShieldAlert class="h-4 w-4" aria-hidden="true" />
										{marked.length > 0
											? m.registration_risks_marked({
													count: marked.length,
													total: risks.length
												})
											: m.registration_no_risks()}
									</p>
									{#if marked.length > 0}
										<div class="mt-2 flex flex-wrap gap-1.5">
											{#each marked as risk (risk.label)}
												<Badge tone="error" dot>{risk.label}</Badge>
											{/each}
										</div>
										{#if unmarked.length > 0}
											<p class="mt-2 text-sm text-text-muted">
												{m.registration_not_marked({
													list: unmarked.map((risk) => risk.label.toLowerCase()).join(', ')
												})}
											</p>
										{/if}
									{/if}
									<p class="mt-2 text-sm text-text-muted">
										{registration.risk_additional_notes || m.registration_no_risk_notes()}
									</p>
								</div>
							</div>
						</Card>

						<Card
							title={m.documents()}
							count={m.registration_documents_count({
								count: uploadedCount,
								total: documents.length
							})}
							padding="none"
						>
							<ul class="divide-y divide-border/60">
								{#each documents as document (document.key)}
									{@const isUploadingDocument = uploadingDocumentKey === document.key}
									{@const uploadError = documentUploadErrors[document.key]}
									<li class="px-5 py-2.5">
										{#key documentInputResetKeys[document.key] ?? 0}
											<input
												id={`registration-document-${document.key}`}
												type="file"
												accept={registrationDocumentAccept}
												class="hidden"
												disabled={uploadingDocumentKey !== null}
												onchange={(event) =>
													handleRegistrationDocumentSelect(registration.id, document, event)}
											/>
										{/key}
										<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
											<div class="flex min-w-0 items-center gap-2 text-sm">
												{#if document.legacyId}
													<CheckCircle2 class="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
												{:else}
													<FileText class="h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
												{/if}
												<span class="text-text">{document.label}</span>
											</div>
											<div class="flex min-w-0 items-center gap-2">
												{#if isUploadingDocument}
													<span class="text-sm text-brand">
														{m.document_uploading()}
														{documentUploadProgress[document.key] ?? 0}%
													</span>
												{:else if document.document}
													<span
														class="max-w-[14rem] truncate text-sm text-text-muted"
														title={document.document.name}
														>{document.document.name} · {formatFileSize(
															document.document.size
														)}</span
													>
												{:else if document.legacyId}
													<span class="text-sm text-text-muted">{m.uploaded_file()}</span>
												{:else}
													<span class="text-sm text-text-subtle">{m.not_uploaded()}</span>
												{/if}
												{#if document.legacyId}
													<Button
														variant="ghost"
														size="sm"
														onclick={() => document.legacyId && downloadDocument(document.legacyId)}
														disabled={downloadingDocumentId !== null || isUploadingDocument}
														isLoading={downloadingDocumentId === document.legacyId}
														aria-label={`${m.download_file()}: ${document.label}`}
													>
														<Download class="h-4 w-4" aria-hidden="true" />
													</Button>
												{/if}
												{#if canUpdate}
													<Button
														variant="ghost"
														size="sm"
														onclick={() => openRegistrationDocumentPicker(document.key)}
														disabled={uploadingDocumentKey !== null}
														aria-label={`${document.legacyId ? m.replace_document() : m.upload_document()}: ${document.label}`}
													>
														{#if document.legacyId}
															{m.replace_document()}
														{:else}
															<Plus class="h-4 w-4" aria-hidden="true" />
															{m.upload_document()}
														{/if}
													</Button>
												{/if}
											</div>
										</div>
										{#if isUploadingDocument}
											<div class="mt-1.5 h-1 overflow-hidden rounded-full bg-border/60">
												<div
													class="h-full bg-brand transition-all duration-300"
													style:width={`${documentUploadProgress[document.key] ?? 0}%`}
												></div>
											</div>
										{:else if uploadError}
											<p class="mt-1 text-sm text-error-strong">{uploadError}</p>
										{/if}
									</li>
								{/each}
							</ul>
						</Card>
					</div>

					<div class="space-y-6">
						<Card title={m.client()} padding="none">{@render facts(clientFacts(registration))}</Card
						>
						<Card title={m.registration_school_work()} padding="none">
							{@render facts(schoolWorkFacts(registration))}
						</Card>
						<Card title={m.referrer()} padding="none">
							{@render facts(referrerFacts(registration))}
						</Card>
						<Card title={m.registration_guardians()} padding="none">
							{@const people = guardians(registration)}
							{#if people.length > 0}
								<ul class="divide-y divide-border/60">
									{#each people as guardian, i (i)}
										<li class="px-5 py-2.5 text-sm">
											<p class="text-text">
												{guardian.name || m.guardian()}
												{#if guardian.relationship}
													<span class="text-text-muted">· {guardian.relationship}</span>
												{/if}
											</p>
											<!-- eslint-disable svelte/no-navigation-without-resolve -- mailto/tel links -->
											{#if guardian.phone}
												<a href="tel:{guardian.phone}" class="block text-brand hover:underline"
													>{guardian.phone}</a
												>
											{/if}
											{#if guardian.email}
												<a
													href="mailto:{guardian.email}"
													class="block break-all text-brand hover:underline">{guardian.email}</a
												>
											{/if}
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										</li>
									{/each}
								</ul>
							{:else}
								<p class="px-5 py-3 text-sm text-text-subtle">{m.no_info_added()}</p>
							{/if}
						</Card>
					</div>
				</div>
			{/if}
		{/if}
	{/await}
</section>

{#if intakeRegistration && canCreateIntake}
	<CreateIntakeWizard
		bind:open={showIntakeWizard}
		registration={intakeRegistration}
		onCreated={refreshAfterIntakeCreated}
	/>
{/if}
