<script lang="ts">
	import Input from '$lib/components/ui/Input.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Checkbox from '$lib/components/ui/Checkbox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import FileUpload from '$lib/components/ui/FileUpload.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import Textarea from '$lib/components/ui/Textarea.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { Check, Plus, Trash2 } from 'lucide-svelte';
	import { lookupAddressByPostcode } from '$lib/api/pdok';
	import {
		createRegistrationUploadSession,
		initRegistrationUpload,
		submitRegistration,
		uploadRegistrationFile
	} from '$lib/api/registration';
	import type {
		ClientGender,
		EducationLevel,
		InitRegistrationUploadRequest,
		RegistrationRequest
	} from '$lib/types/api';
	import { m } from '$lib/paraglide/messages';

	const MAX_REGISTRATION_UPLOAD_SIZE = 20 * 1024 * 1024;
	const REGISTRATION_UPLOAD_ACCEPT = 'application/pdf,image/jpeg,image/png';
	const SUPPORTED_REGISTRATION_UPLOAD_TYPES = new Set<
		InitRegistrationUploadRequest['content_type']
	>(['application/pdf', 'image/jpeg', 'image/png']);
	type RegistrationEducationLevel = EducationLevel | '';

	// Today as YYYY-MM-DD in the user's time zone (toISOString() gives the UTC date, which is
	// yesterday between midnight and 01:00/02:00 in the Netherlands).
	const todayLocal = () => {
		const now = new Date();
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
	};

	// Form State
	let form = $state({
		// Client Info
		client_first_name: '',
		client_last_name: '',
		client_bsn_number: '',
		client_gender: '' as ClientGender,
		client_date_of_birth: '',
		client_nationality: '',
		client_phone_number: '',
		client_email: '',
		client_street: '',
		client_house_number: '',
		client_house_number_addition: '',
		client_postal_code: '',
		client_city: '',
		application_date: todayLocal(),

		// Referrer Info
		referrer_first_name: '',
		referrer_last_name: '',
		referrer_organization: '',
		referrer_job_title: '',
		referrer_phone_number: '',
		referrer_email: '',
		referrer_signature: false,

		// Guardians
		guardian1_first_name: '',
		guardian1_last_name: '',
		guardian1_relationship: '',
		guardian1_phone_number: '',
		guardian1_email: '',
		guardian2_first_name: '',
		guardian2_last_name: '',
		guardian2_relationship: '',
		guardian2_phone_number: '',
		guardian2_email: '',

		// Education
		education_institution: '',
		education_mentor_name: '',
		education_mentor_phone: '',
		education_mentor_email: '',
		education_currently_enrolled: false,
		education_additional_notes: '',
		education_level: '' as RegistrationEducationLevel,

		// Work
		work_current_employer: '',
		work_employer_phone: '',
		work_employer_email: '',
		work_current_position: '',
		work_currently_employed: false,
		work_start_date: '',
		work_additional_notes: '',

		// Care
		care_protected_living: false,
		care_assisted_independent_living: false,
		care_room_training_center: false,
		care_ambulatory_guidance: false,

		// Risks
		risk_aggressive_behavior: false,
		risk_suicidal_selfharm: false,
		risk_substance_abuse: false,
		risk_psychiatric_issues: false,
		risk_criminal_history: false,
		risk_flight_behavior: false,
		risk_weapon_possession: false,
		risk_sexual_behavior: false,
		risk_day_night_rhythm: false,
		risk_other: false,
		risk_other_description: '',
		risk_additional_notes: '',

		// Documents
		document_referral: null as string | null,
		document_education_report: null as string | null,
		document_psychiatric_report: null as string | null,
		document_diagnosis: null as string | null,
		document_safety_plan: null as string | null,
		document_id_copy: null as string | null,

		// Additional Info
		client_goals: [''],
		application_reason: ''
	});

	let currentStep = $state(0);
	let isLookupLoading = $state(false);
	let lookupMessage = $state('');
	let isSubmitting = $state(false);
	let submitError = $state('');
	let registrationToken = $state<string | null>(null);
	let isPreparingUploadSession = $state(false);
	let uploadSessionError = $state('');
	let lookupTimer: ReturnType<typeof setTimeout> | null = null;

	const steps = [
		m.client_information(),
		m.referrer_details(),
		m.guardians(),
		m.education_work(),
		m.care_risks(),
		m.documents()
	];

	const normalizePostalCode = (value: string) => value.replace(/\s+/g, '').toUpperCase().trim();

	const formatPostalCode = (value: string) => {
		const normalized = normalizePostalCode(value);
		if (normalized.length <= 4) return normalized;
		return `${normalized.slice(0, 4)} ${normalized.slice(4, 6)}`;
	};

	const isPostalCodeValid = (value: string) => /^\d{4}\s?[A-Za-z]{2}$/.test(value.trim());
	const emptyToNull = (value: string) => {
		const trimmed = value.trim();
		return trimmed ? trimmed : null;
	};
	const emptyDateToNull = (value: string) => (value ? value : null);

	async function createUploadSession() {
		if (registrationToken || isPreparingUploadSession) return;

		isPreparingUploadSession = true;
		uploadSessionError = '';

		try {
			const session = await createRegistrationUploadSession();
			registrationToken = session.registration_token;
		} catch (error) {
			uploadSessionError = error instanceof Error ? error.message : m.upload_session_failed();
		} finally {
			isPreparingUploadSession = false;
		}
	}

	onMount(() => {
		void createUploadSession();
	});

	const runLookup = async (postcodeValue: string, numberValue: string) => {
		if (!isPostalCodeValid(postcodeValue)) return;
		isLookupLoading = true;
		lookupMessage = '';
		try {
			const result = await lookupAddressByPostcode(postcodeValue, numberValue);
			if (!result) {
				lookupMessage = m.address_not_found_manual();
				return;
			}
			form.client_street = result.street;
			form.client_city = result.city;
		} catch (error) {
			lookupMessage = error instanceof Error ? error.message : m.address_lookup_failed();
		} finally {
			isLookupLoading = false;
		}
	};

	const scheduleLookup = (postcodeValue: string, numberValue: string) => {
		lookupMessage = '';
		if (!postcodeValue.trim() || !numberValue.trim()) return;
		if (lookupTimer) clearTimeout(lookupTimer);
		lookupTimer = setTimeout(() => {
			void runLookup(postcodeValue, numberValue);
		}, 400);
	};

	function nextStep() {
		if (currentStep < steps.length - 1) {
			currentStep++;
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	function prevStep() {
		if (currentStep > 0) {
			currentStep--;
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	async function handleSubmit() {
		submitError = '';
		isSubmitting = true;
		try {
			if (
				form.guardian1_email.trim() &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardian1_email.trim())
			) {
				throw new Error(`${m.guardian()}: ${m.invalid_email()}`);
			}
			if (
				form.guardian2_email.trim() &&
				!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardian2_email.trim())
			) {
				throw new Error(`${m.guardian()}: ${m.invalid_email()}`);
			}

			if (!registrationToken) {
				await createUploadSession();
			}

			if (!registrationToken) {
				throw new Error(uploadSessionError || m.upload_session_not_ready());
			}

			await submitRegistration(buildRegistrationPayload(), registrationToken);
			alert(m.registration_submitted_success());
			// Reset form or redirect
			window.location.href = '/';
		} catch (error) {
			submitError = error instanceof Error ? error.message : m.registration_submit_failed();
		} finally {
			isSubmitting = false;
		}
	}

	const genderOptions = [
		{ label: m.male(), value: 'male' },
		{ label: m.female(), value: 'female' },
		{ label: m.other(), value: 'other' },
		{ label: m.unknown(), value: 'unknown' }
	];

	const educationLevelOptions: Array<{ label: string; value: EducationLevel }> = [
		{ label: m.education_primary(), value: 'primary' },
		{ label: m.education_secondary(), value: 'secondary' },
		{ label: m.education_higher(), value: 'higher' },
		{ label: m.education_none(), value: 'none' }
	];

	function addGoal() {
		if (!form.client_goals) form.client_goals = [];
		form.client_goals = [...form.client_goals, ''];
	}

	function removeGoal(index: number) {
		if (!form.client_goals) return;
		form.client_goals = form.client_goals.filter((_, i) => i !== index);
	}

	function buildRegistrationPayload(): RegistrationRequest {
		const {
			education_institution,
			education_mentor_name,
			education_mentor_phone,
			education_mentor_email,
			education_currently_enrolled,
			education_additional_notes,
			education_level,
			work_current_employer,
			work_employer_phone,
			work_employer_email,
			work_current_position,
			work_currently_employed,
			work_start_date,
			work_additional_notes,
			...payload
		} = form;

		return {
			...payload,
			referrer_job_title: emptyToNull(form.referrer_job_title),
			guardian1_first_name: emptyToNull(form.guardian1_first_name),
			guardian1_last_name: emptyToNull(form.guardian1_last_name),
			guardian1_relationship: emptyToNull(form.guardian1_relationship),
			guardian1_phone_number: emptyToNull(form.guardian1_phone_number),
			guardian1_email: emptyToNull(form.guardian1_email),
			guardian2_first_name: emptyToNull(form.guardian2_first_name),
			guardian2_last_name: emptyToNull(form.guardian2_last_name),
			guardian2_relationship: emptyToNull(form.guardian2_relationship),
			guardian2_phone_number: emptyToNull(form.guardian2_phone_number),
			guardian2_email: emptyToNull(form.guardian2_email),
			client_house_number_addition: emptyToNull(form.client_house_number_addition),
			client_date_of_birth: emptyDateToNull(form.client_date_of_birth),
			application_reason: emptyToNull(form.application_reason),
			risk_other_description: emptyToNull(form.risk_other_description),
			risk_additional_notes: emptyToNull(form.risk_additional_notes),
			education: {
				institution: emptyToNull(education_institution),
				mentor_name: emptyToNull(education_mentor_name),
				mentor_phone: emptyToNull(education_mentor_phone),
				mentor_email: emptyToNull(education_mentor_email),
				currently_enrolled: education_currently_enrolled,
				additional_notes: emptyToNull(education_additional_notes),
				level: education_level || null
			},
			work: {
				current_employer: emptyToNull(work_current_employer),
				employer_phone: emptyToNull(work_employer_phone),
				employer_email: emptyToNull(work_employer_email),
				current_position: emptyToNull(work_current_position),
				currently_employed: work_currently_employed,
				start_date: emptyDateToNull(work_start_date),
				additional_notes: emptyToNull(work_additional_notes)
			}
		};
	}

	async function uploadRegistrationDocument(
		file: File,
		onProgress?: (progress: number) => void
	): Promise<{ file_id: string }> {
		if (
			!SUPPORTED_REGISTRATION_UPLOAD_TYPES.has(
				file.type as InitRegistrationUploadRequest['content_type']
			)
		) {
			throw new Error(m.registration_upload_type_error());
		}

		if (file.size > MAX_REGISTRATION_UPLOAD_SIZE) {
			throw new Error(m.registration_upload_size_error());
		}

		if (!registrationToken) {
			await createUploadSession();
		}

		if (!registrationToken) {
			throw new Error(uploadSessionError || m.upload_session_not_ready());
		}

		const contentType = file.type as InitRegistrationUploadRequest['content_type'];
		const initData = await initRegistrationUpload(
			{
				filename: file.name,
				content_type: contentType,
				size: file.size
			},
			registrationToken
		);

		await uploadRegistrationFile(initData.upload_url, file, contentType, onProgress);

		return { file_id: initData.file_id };
	}
</script>

<svelte:head>
	<title>{`${m.client_registration()} | MaiCare Solutions`}</title>
</svelte:head>

{#snippet sectionTitle(title: string)}
	<h3 class="mb-4 text-base font-semibold text-text">{title}</h3>
{/snippet}

<div class="min-h-screen bg-bg">
	<header class="border-b border-border bg-surface">
		<div class="mx-auto flex h-topbar max-w-4xl items-center justify-between px-4">
			<!-- The logo has dark text: the white chip keeps it readable in dark mode. -->
			<div class="rounded-control bg-white px-2 py-1">
				<img
					src="/maicare-logo.svg"
					alt="MaiCare Solutions"
					class="h-9 w-36 object-contain"
					loading="eager"
				/>
			</div>
			<LanguageSwitcher />
		</div>
	</header>

	<main class="mx-auto max-w-4xl space-y-4 px-4 py-6 md:py-8">
		<div>
			<h1 class="text-page-title font-bold text-text">{m.client_registration()}</h1>
			<p class="mt-1 text-sm text-text-muted">{m.client_registration_subtitle()}</p>
		</div>

		<!-- Progress: every step on wider screens, "Step n of 6" with a bar on a phone. -->
		<nav aria-label={m.registration_steps_label()}>
			<ol class="hidden flex-wrap gap-x-5 gap-y-2 md:flex">
				{#each steps as step, i (step)}
					<li class="flex items-center gap-2" aria-current={i === currentStep ? 'step' : undefined}>
						<span
							class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums {i ===
							currentStep
								? 'bg-brand text-white'
								: i < currentStep
									? 'bg-success/15 text-success-strong'
									: 'bg-surface text-text-subtle ring-1 ring-border'}"
						>
							{#if i < currentStep}
								<Check class="h-3.5 w-3.5" aria-hidden="true" />
							{:else}
								{i + 1}
							{/if}
						</span>
						<span
							class="text-sm {i === currentStep
								? 'font-medium text-text'
								: i < currentStep
									? 'text-text-muted'
									: 'text-text-subtle'}"
						>
							{step}
						</span>
					</li>
				{/each}
			</ol>
			<div class="md:hidden">
				<p class="text-sm">
					<span class="font-medium text-text">{steps[currentStep]}</span>
					<span class="text-text-muted">
						· {m.registration_step_of({ current: currentStep + 1, total: steps.length })}
					</span>
				</p>
				<div class="mt-2 grid grid-cols-6 gap-1" aria-hidden="true">
					{#each steps as step, i (step)}
						<div class="h-1 rounded-full {i <= currentStep ? 'bg-brand' : 'bg-border'}"></div>
					{/each}
				</div>
			</div>
		</nav>

		<!-- Form -->
		<div class="rounded-card border border-border bg-surface p-5 shadow-card md:p-8">
			<div>
				{#if currentStep === 0}
					<div in:fade={{ duration: 200 }}>
						<h2 class="mb-5 text-lg font-semibold text-text">{m.client_information()}</h2>
						<div class="grid gap-4 md:grid-cols-2">
							<Input
								label={m.first_name()}
								bind:value={form.client_first_name}
								placeholder={m.example_first_name()}
							/>
							<Input
								label={m.last_name()}
								bind:value={form.client_last_name}
								placeholder={m.example_last_name()}
							/>
							<Input
								label={m.bsn_number()}
								bind:value={form.client_bsn_number}
								placeholder={m.example_bsn()}
							/>
							<DatePicker label={m.date_of_birth()} bind:value={form.client_date_of_birth} />
							<DatePicker label={m.application_date()} bind:value={form.application_date} />
							<Select
								label={m.gender()}
								options={genderOptions}
								bind:value={form.client_gender}
								placeholder={m.select_gender()}
							/>

							<Input
								label={m.nationality()}
								bind:value={form.client_nationality}
								placeholder={m.example_nationality()}
							/>
							<Input
								label={m.phone_number()}
								bind:value={form.client_phone_number}
								placeholder={m.example_phone_nl()}
							/>
							<div class="md:col-span-2">
								<Input
									label={m.email_address()}
									type="email"
									bind:value={form.client_email}
									placeholder={m.example_personal_email()}
								/>
							</div>
						</div>

						<div class="mt-6 border-t border-border pt-6">
							{@render sectionTitle(m.address_details())}
							<div class="grid gap-4 md:grid-cols-3">
								<Input
									label={m.postal_code()}
									bind:value={form.client_postal_code}
									placeholder={m.example_postal_code()}
									oninput={() => {
										scheduleLookup(form.client_postal_code, form.client_house_number);
									}}
									onblur={() => {
										form.client_postal_code = formatPostalCode(form.client_postal_code);
										scheduleLookup(form.client_postal_code, form.client_house_number);
									}}
								/>
								<Input
									label={m.house_number()}
									bind:value={form.client_house_number}
									placeholder={m.example_house_number()}
									oninput={() => {
										scheduleLookup(form.client_postal_code, form.client_house_number);
									}}
								/>
								<Input
									label={m.addition_optional()}
									bind:value={form.client_house_number_addition}
									placeholder={m.example_house_number_addition()}
								/>
							</div>
							<div class="mt-4 grid gap-4 md:grid-cols-2">
								<Input
									label={m.street()}
									bind:value={form.client_street}
									placeholder={m.example_street_name()}
								/>
								<Input
									label={m.city()}
									bind:value={form.client_city}
									placeholder={m.example_city_name()}
								/>
							</div>
							{#if isLookupLoading}
								<p class="mt-3 text-xs text-text-muted">{m.looking_up_address()}</p>
							{/if}
							{#if lookupMessage}
								<p
									class="mt-3 rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-strong"
								>
									{lookupMessage}
								</p>
							{/if}
						</div>
					</div>
				{:else if currentStep === 1}
					<div in:fade={{ duration: 200 }}>
						<h2 class="mb-5 text-lg font-semibold text-text">{m.referrer_details()}</h2>
						<div class="grid gap-4 md:grid-cols-2">
							<Input
								label={m.first_name()}
								bind:value={form.referrer_first_name}
								placeholder={m.example_first_name()}
							/>
							<Input
								label={m.last_name()}
								bind:value={form.referrer_last_name}
								placeholder={m.example_last_name()}
							/>
							<div class="md:col-span-2">
								<Input
									label={m.referrer_organization()}
									bind:value={form.referrer_organization}
									placeholder={m.placeholder_organization_name()}
								/>
							</div>
							<Input
								label={m.job_title()}
								bind:value={form.referrer_job_title}
								placeholder={m.placeholder_case_manager()}
							/>
							<Input
								label={m.phone_number()}
								bind:value={form.referrer_phone_number}
								placeholder={m.example_phone_nl()}
							/>
							<div class="md:col-span-2">
								<Input
									label={m.email_address()}
									type="email"
									bind:value={form.referrer_email}
									placeholder={m.example_work_email()}
								/>
							</div>
							<div class="pt-2 md:col-span-2">
								<Checkbox
									label={m.referrer_confirm_authorized()}
									bind:checked={form.referrer_signature}
								/>
							</div>
						</div>
					</div>
				{:else if currentStep === 2}
					<div in:fade={{ duration: 200 }}>
						<h2 class="mb-5 text-lg font-semibold text-text">{m.guardians_contact()}</h2>

						<section>
							{@render sectionTitle(m.primary_guardian())}
							<div class="grid gap-4 md:grid-cols-2">
								<Input
									label={m.first_name()}
									bind:value={form.guardian1_first_name}
									placeholder={m.placeholder_guardian_name()}
								/>
								<Input
									label={m.last_name()}
									bind:value={form.guardian1_last_name}
									placeholder={m.placeholder_surname()}
								/>
								<Input
									label={m.relationship()}
									bind:value={form.guardian1_relationship}
									placeholder={m.placeholder_relationship_example()}
								/>
								<Input
									label={m.phone_number()}
									bind:value={form.guardian1_phone_number}
									placeholder={m.example_phone_nl()}
								/>
								<div class="md:col-span-2">
									<Input
										label={m.email_address()}
										type="email"
										bind:value={form.guardian1_email}
										placeholder={m.example_personal_email()}
									/>
								</div>
							</div>
						</section>

						<section class="mt-6 border-t border-border pt-6">
							{@render sectionTitle(m.secondary_guardian_optional())}
							<div class="grid gap-4 md:grid-cols-2">
								<Input
									label={m.first_name()}
									bind:value={form.guardian2_first_name}
									placeholder={m.placeholder_guardian_name()}
								/>
								<Input
									label={m.last_name()}
									bind:value={form.guardian2_last_name}
									placeholder={m.placeholder_surname()}
								/>
								<Input
									label={m.relationship()}
									bind:value={form.guardian2_relationship}
									placeholder={m.placeholder_relationship_example()}
								/>
								<Input
									label={m.phone_number()}
									bind:value={form.guardian2_phone_number}
									placeholder={m.example_phone_nl()}
								/>
								<div class="md:col-span-2">
									<Input
										label={m.email_address()}
										type="email"
										bind:value={form.guardian2_email}
										placeholder={m.example_personal_email()}
									/>
								</div>
							</div>
						</section>
					</div>
				{:else if currentStep === 3}
					<div in:fade={{ duration: 200 }}>
						<h2 class="mb-5 text-lg font-semibold text-text">{m.education_work()}</h2>

						<section>
							<div class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
								<h3 class="text-base font-semibold text-text">{m.education()}</h3>
								<Checkbox
									label={m.currently_enrolled()}
									bind:checked={form.education_currently_enrolled}
								/>
							</div>
							<div class="grid gap-4 md:grid-cols-2">
								<div class="md:col-span-2">
									<Input
										label={m.institution_name()}
										bind:value={form.education_institution}
										placeholder={m.placeholder_school_university()}
									/>
								</div>
								<Select
									label={m.level()}
									options={educationLevelOptions}
									bind:value={form.education_level}
									placeholder={m.select_option()}
								/>
								<Input
									label={m.mentor_name()}
									bind:value={form.education_mentor_name}
									placeholder={m.mentor_name()}
								/>
								<Input
									label={m.mentor_phone()}
									bind:value={form.education_mentor_phone}
									placeholder={m.example_phone_nl()}
								/>
								<Input
									label={m.mentor_email()}
									type="email"
									bind:value={form.education_mentor_email}
									placeholder={m.example_work_email()}
								/>
								<div class="md:col-span-2">
									<Input
										label={m.additional_notes()}
										bind:value={form.education_additional_notes}
										placeholder={m.placeholder_additional_details()}
									/>
								</div>
							</div>
						</section>

						<section class="mt-6 border-t border-border pt-6">
							<div class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
								<h3 class="text-base font-semibold text-text">{m.work()}</h3>
								<Checkbox
									label={m.currently_employed()}
									bind:checked={form.work_currently_employed}
								/>
							</div>
							<div class="grid gap-4 md:grid-cols-2">
								<Input
									label={m.current_employer()}
									bind:value={form.work_current_employer}
									placeholder={m.placeholder_company_name()}
								/>
								<Input
									label={m.position()}
									bind:value={form.work_current_position}
									placeholder={m.job_title()}
								/>
								<Input
									label={m.employer_phone()}
									bind:value={form.work_employer_phone}
									placeholder={m.example_phone_nl()}
								/>
								<Input
									label={m.employer_email()}
									type="email"
									bind:value={form.work_employer_email}
									placeholder={m.example_work_email()}
								/>
								<DatePicker label={m.start_date()} bind:value={form.work_start_date} />
								<div class="md:col-span-2">
									<Input
										label={m.additional_notes()}
										bind:value={form.work_additional_notes}
										placeholder={m.placeholder_work_details()}
									/>
								</div>
							</div>
						</section>
					</div>
				{:else if currentStep === 4}
					<div in:fade={{ duration: 200 }}>
						<h2 class="mb-5 text-lg font-semibold text-text">{m.care_risks()}</h2>

						<section>
							{@render sectionTitle(m.goals_reason())}
							<div class="grid gap-4 md:grid-cols-2">
								<div class="space-y-1.5">
									<div class="flex items-center justify-between">
										<span class="text-sm font-medium text-text">{m.client_goals()}</span>
										<Button variant="ghost" size="sm" onclick={addGoal} class="gap-1">
											<Plus class="h-3.5 w-3.5" aria-hidden="true" />
											{m.add_goal()}
										</Button>
									</div>
									{#if form.client_goals && form.client_goals.length > 0}
										<div class="space-y-2">
											{#each form.client_goals, index (index)}
												<div class="flex gap-2">
													<div class="min-w-0 flex-1">
														<Input
															bind:value={form.client_goals[index]}
															placeholder={m.enter_a_goal()}
															aria-label={`${m.client_goals()} ${index + 1}`}
														/>
													</div>
													{#if form.client_goals.length > 1}
														<button
															type="button"
															onclick={() => removeGoal(index)}
															aria-label={m.registration_remove_goal()}
															class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text-muted transition-colors hover:bg-error/10 hover:text-error"
														>
															<Trash2 class="h-4 w-4" aria-hidden="true" />
														</button>
													{/if}
												</div>
											{/each}
										</div>
									{:else}
										<p
											class="rounded-control border border-dashed border-border p-4 text-center text-sm text-text-muted"
										>
											{m.no_goals_added()}
										</p>
									{/if}
								</div>
								<Textarea
									label={m.reason_for_application()}
									bind:value={form.application_reason}
									placeholder={m.placeholder_application_reason()}
									rows={3}
								/>
							</div>
						</section>

						<section class="mt-6 border-t border-border pt-6">
							{@render sectionTitle(m.care_needs())}
							<div class="grid gap-3 md:grid-cols-2">
								<Checkbox label={m.protected_living()} bind:checked={form.care_protected_living} />
								<Checkbox
									label={m.assisted_independent_living()}
									bind:checked={form.care_assisted_independent_living}
								/>
								<Checkbox
									label={m.room_training_center()}
									bind:checked={form.care_room_training_center}
								/>
								<Checkbox
									label={m.ambulatory_guidance()}
									bind:checked={form.care_ambulatory_guidance}
								/>
							</div>
						</section>

						<section class="mt-6 border-t border-border pt-6">
							{@render sectionTitle(m.risk_factors())}
							<div class="grid gap-3 md:grid-cols-2">
								<Checkbox
									label={m.aggressive_behavior()}
									bind:checked={form.risk_aggressive_behavior}
								/>
								<Checkbox
									label={m.suicidal_selfharm()}
									bind:checked={form.risk_suicidal_selfharm}
								/>
								<Checkbox label={m.substance_abuse()} bind:checked={form.risk_substance_abuse} />
								<Checkbox
									label={m.psychiatric_issues()}
									bind:checked={form.risk_psychiatric_issues}
								/>
								<Checkbox label={m.criminal_history()} bind:checked={form.risk_criminal_history} />
								<Checkbox label={m.flight_behavior()} bind:checked={form.risk_flight_behavior} />
								<Checkbox
									label={m.weapon_possession()}
									bind:checked={form.risk_weapon_possession}
								/>
								<Checkbox label={m.sexual_behavior()} bind:checked={form.risk_sexual_behavior} />
								<Checkbox label={m.day_night_rhythm()} bind:checked={form.risk_day_night_rhythm} />
								<Checkbox label={m.other()} bind:checked={form.risk_other} />
							</div>
							{#if form.risk_other}
								<div class="mt-4" in:fade>
									<Input
										label={m.description_other_risks()}
										bind:value={form.risk_other_description}
									/>
								</div>
							{/if}
							<div class="mt-4">
								<Input label={m.additional_risk_notes()} bind:value={form.risk_additional_notes} />
							</div>
						</section>
					</div>
				{:else if currentStep === 5}
					<div in:fade={{ duration: 200 }}>
						<h2 class="text-lg font-semibold text-text">{m.documents()}</h2>
						<p class="mt-1 mb-5 text-sm text-text-muted">{m.upload_documents()}</p>

						{#if isPreparingUploadSession}
							<p class="mb-5 text-sm text-text-muted" role="status">
								{m.preparing_upload_session()}
							</p>
						{:else if uploadSessionError}
							<div class="mb-5">
								<InlineErrorBanner
									title={m.registration_uploads_unavailable()}
									message={uploadSessionError}
									onRetry={createUploadSession}
								/>
							</div>
						{/if}

						<div class="grid gap-4 md:grid-cols-2">
							<FileUpload
								label={m.referral_document()}
								bind:fileId={form.document_referral}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
							<FileUpload
								label={m.education_report()}
								bind:fileId={form.document_education_report}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
							<FileUpload
								label={m.psychiatric_report()}
								bind:fileId={form.document_psychiatric_report}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
							<FileUpload
								label={m.diagnosis_info()}
								bind:fileId={form.document_diagnosis}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
							<FileUpload
								label={m.safety_plan()}
								bind:fileId={form.document_safety_plan}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
							<FileUpload
								label={m.id_copy()}
								bind:fileId={form.document_id_copy}
								accept={REGISTRATION_UPLOAD_ACCEPT}
								disabled={!registrationToken || isPreparingUploadSession || !!uploadSessionError}
								helperText={m.registration_upload_helper()}
								uploadFile={uploadRegistrationDocument}
							/>
						</div>

						{#if submitError}
							<div class="mt-5">
								<InlineErrorBanner title={m.registration_submit_failed()} message={submitError} />
							</div>
						{/if}
					</div>
				{/if}
			</div>

			<!-- Navigation Buttons -->
			<div class="mt-6 flex justify-between border-t border-border pt-5">
				<Button
					variant="ghost"
					onclick={prevStep}
					disabled={currentStep === 0}
					class={currentStep === 0 ? 'invisible' : ''}
				>
					{m.previous()}
				</Button>
				{#if currentStep === steps.length - 1}
					<Button variant="primary" onclick={handleSubmit} isLoading={isSubmitting}
						>{m.submit_application()}</Button
					>
				{:else}
					<Button variant="primary" onclick={nextStep}>{m.next_step()}</Button>
				{/if}
			</div>
		</div>
	</main>
</div>
