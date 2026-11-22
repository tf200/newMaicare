<!--
	Involved employees tab. The care team grouped by role on the left, the coordinator in its own
	card on the right (the coordinator starts evaluations, so it is managed separately).
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { defaults, superForm } from 'sveltekit-superforms';
	import { valibotClient } from 'sveltekit-superforms/adapters';
	import {
		createInvolvedEmployeeSchema,
		type InvolvedEmployeeFormInput
	} from '$lib/schemas/involved-employee';
	import { formatFormError } from '$lib/utils/form-errors';
	import { createClientCoordinatorSchema } from '$lib/schemas/client-coordinator';
	import { Pencil, Plus, Trash2, UserRoundCog } from 'lucide-svelte';
	import {
		createClientInvolvedEmployee,
		deleteClientCoordinator,
		deleteClientInvolvedEmployee,
		updateClientInvolvedEmployee,
		updateClientCoordinator
	} from '$lib/api/clients';
	import { listEmployees, type EmployeeListItem } from '$lib/api/employees';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import DatePicker from '$lib/components/ui/DatePicker.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import type {
		ClientCoordinatorAssignment,
		ClientInvolvedEmployee,
		ClientInvolvedEmployeeRole,
		ClientInvolvedRole
	} from '$lib/types/api';
	import { formatOverviewDate } from '../_components/overview-date';
	import { useClientBreadcrumbs } from '../_components/client-breadcrumbs.svelte';
	import type { ClientDetailLoadResult } from '../+layout';
	import type {
		CoordinatorLoadResult,
		InvolvedEmployeeRolesLoadResult,
		InvolvedEmployeesLoadResult
	} from './+page';

	let { data } = $props<{
		data: {
			involvedEmployeesData: Promise<InvolvedEmployeesLoadResult>;
			rolesData: Promise<InvolvedEmployeeRolesLoadResult>;
			coordinatorData: Promise<CoordinatorLoadResult>;
			clientData?: Promise<ClientDetailLoadResult>;
		};
	}>();
	const auth = getAuthState();
	const toast = getToastState();
	const dataPromise = $derived(data.involvedEmployeesData);
	const rolesPromise = $derived(data.rolesData);
	const coordinatorPromise = $derived(data.coordinatorData);
	const clientId = $derived(page.params.id ?? '');

	useClientBreadcrumbs(
		() => clientId,
		() => data.clientData,
		m.involved_employees
	);

	const canCreate = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INVOLVED_EMPLOYEE_CREATE));
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INVOLVED_EMPLOYEE_UPDATE));
	const canDelete = $derived(auth.hasPermission(PERMISSIONS.CLIENT.INVOLVED_EMPLOYEE_DELETE));
	const canManageCoordinator = $derived(canCreate && canUpdate);

	let modalOpen = $state(false);
	let editing = $state<ClientInvolvedEmployee | null>(null);
	let memberEmployeeName = $state('');
	let saving = $state(false);
	let submissionRequested = $state(false);
	let formError = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let coordinatorError = $state<string | null>(null);
	let coordinatorModalOpen = $state(false);
	let coordinatorEmployeeName = $state('');
	let coordinatorHasAssignment = $state(false);
	let coordinatorSaving = $state(false);
	let coordinatorSubmissionRequested = $state(false);
	let coordinatorInitial = $state({ employeeId: '', startDate: '' });
	let roleCatalog = $state.raw<ClientInvolvedEmployeeRole[]>([]);
	let rolesLoading = $state(true);
	const rolesAvailable = $derived(!rolesLoading && roleCatalog.length > 0);

	type PendingRemoval =
		| { kind: 'member'; item: ClientInvolvedEmployee }
		| { kind: 'coordinator'; assignment: ClientCoordinatorAssignment };
	let pendingRemoval = $state<PendingRemoval | null>(null);
	let removing = $state(false);

	// Role names live in the app's messages; the backend catalog is Dutch only and is the fallback.
	const roleText: Record<ClientInvolvedRole, { label: () => string; description: () => string }> = {
		coordinator: {
			label: m.involved_role_coordinator,
			description: m.involved_role_coordinator_desc
		},
		primary_counselor: {
			label: m.involved_role_primary_counselor,
			description: m.involved_role_primary_counselor_desc
		},
		secondary_counselor: {
			label: m.involved_role_secondary_counselor,
			description: m.involved_role_secondary_counselor_desc
		},
		behavioral_scientist: {
			label: m.involved_role_behavioral_scientist,
			description: m.involved_role_behavioral_scientist_desc
		},
		case_manager: {
			label: m.involved_role_case_manager,
			description: m.involved_role_case_manager_desc
		},
		specialist: {
			label: m.involved_role_specialist,
			description: m.involved_role_specialist_desc
		},
		other: { label: m.involved_role_other, description: m.involved_role_other_desc }
	};
	const isKnownRole = (role: string): role is ClientInvolvedRole => role in roleText;
	const roleLabel = (role: string | undefined) => {
		if (role && isKnownRole(role)) return roleText[role].label();
		return roleCatalog.find((item) => item.role === role)?.label ?? role ?? m.not_available();
	};
	const roleDescription = (role: string | undefined) => {
		if (!role) return undefined;
		if (isKnownRole(role)) return roleText[role].description();
		return roleCatalog.find((item) => item.role === role)?.description;
	};

	// Groups in display order; roles inside a group keep this order too.
	const roleGroups: { label: () => string; roles: ClientInvolvedRole[] }[] = [
		{ label: m.involved_group_counseling, roles: ['primary_counselor', 'secondary_counselor'] },
		{ label: m.involved_group_specialists, roles: ['behavioral_scientist', 'specialist'] },
		{ label: m.involved_group_case_management, roles: ['case_manager'] },
		{ label: m.involved_group_other, roles: ['other'] }
	];

	const groupTeam = (employees: ClientInvolvedEmployee[]) => {
		const team = employees.filter((item) => item.role !== 'coordinator');
		const known = new Set<string>(roleGroups.flatMap((group) => group.roles));
		return roleGroups
			.map((group) => ({
				label: group.label(),
				members: team
					.filter(
						(item) =>
							group.roles.includes(item.role) ||
							(group.roles.includes('other') && !known.has(item.role))
					)
					.sort(
						(a, b) =>
							group.roles.indexOf(a.role) - group.roles.indexOf(b.role) ||
							a.start_date.localeCompare(b.start_date)
					)
			}))
			.filter((group) => group.members.length > 0);
	};

	const formatDate = (value: string | null | undefined) =>
		formatOverviewDate(value ?? undefined, getLocale(), m.not_available_short());

	const initials = (name: string) =>
		name
			.split(' ')
			.filter(Boolean)
			.map((part) => part[0])
			.join('')
			.slice(0, 2)
			.toUpperCase();

	const refreshTeam = () =>
		Promise.all([
			invalidate(`app:client:${clientId}:involved-employees`),
			invalidate(`app:client:${clientId}:detail`)
		]);

	const refreshCoordinator = () =>
		Promise.all([invalidate(`app:client:${clientId}:coordinator`), refreshTeam()]);

	const schema = createInvolvedEmployeeSchema({
		employeeRequired: m.involved_employee_required(),
		startDateRequired: m.involved_employee_required(),
		roleRequired: m.involved_employee_required(),
		dateFormat: m.involved_employee_required()
	});

	const { form, errors, enhance, reset } = superForm(
		defaults<InvolvedEmployeeFormInput>(
			{ employee_id: '', start_date: '', role: '' },
			valibotClient(schema)
		),
		{
			validators: valibotClient(schema),
			SPA: true,
			dataType: 'json',
			onSubmit: ({ cancel }) => {
				if (submissionRequested || saving) cancel();
				else submissionRequested = true;
			},
			onUpdate: async ({ form: result }) => {
				if (!submissionRequested) return;
				if (!result.valid) {
					submissionRequested = false;
					return;
				}
				const selectedRole = roleCatalog.find((role) => role.role === result.data.role);
				if (!rolesAvailable || !selectedRole || selectedRole.role === 'coordinator') {
					formError = m.involved_employee_required();
					submissionRequested = false;
					return;
				}
				saving = true;
				formError = null;
				const wasEditing = editing !== null;
				const name = memberEmployeeName || editing?.employee_name || '';
				try {
					const payload = {
						...result.data,
						start_date: `${result.data.start_date}T00:00:00Z`,
						role: selectedRole.role
					};
					if (editing) await updateClientInvolvedEmployee(clientId, editing.id, payload);
					else await createClientInvolvedEmployee(clientId, payload);
					resetForm();
					modalOpen = false;
					await refreshTeam();
					toast.success(
						wasEditing ? m.involved_employee_updated({ name }) : m.involved_employee_added({ name })
					);
				} catch (error) {
					formError = error instanceof Error ? error.message : m.involved_employee_save_failed();
				} finally {
					saving = false;
					submissionRequested = false;
				}
			}
		}
	);

	const coordinatorSchema = createClientCoordinatorSchema({
		employeeRequired: m.coordinator_employee_required(),
		dateFormat: m.coordinator_date_invalid()
	});
	const {
		form: coordinatorForm,
		errors: coordinatorErrors,
		enhance: enhanceCoordinator,
		reset: resetCoordinator
	} = superForm(defaults({ employee_id: '', start_date: '' }, valibotClient(coordinatorSchema)), {
		id: 'client-coordinator',
		SPA: true,
		dataType: 'json',
		validators: valibotClient(coordinatorSchema),
		onSubmit: ({ cancel }) => {
			if (coordinatorSaving || coordinatorSubmissionRequested || !canManageCoordinator) cancel();
			else coordinatorSubmissionRequested = true;
		},
		onUpdate: async ({ form: result }) => {
			if (!coordinatorSubmissionRequested) return;
			if (!result.valid) {
				coordinatorSubmissionRequested = false;
				return;
			}
			await saveCoordinator();
			coordinatorSubmissionRequested = false;
		}
	});
	const coordinatorUnchanged = $derived(
		$coordinatorForm.employee_id === coordinatorInitial.employeeId &&
			$coordinatorForm.start_date === coordinatorInitial.startDate
	);

	const employeeLabel = (employee: EmployeeListItem) =>
		`${employee.first_name} ${employee.last_name}`.trim();
	const loadEmployeeOptions = async (query: string) =>
		(
			await listEmployees({
				page: 1,
				pageSize: 50,
				search: query,
				isArchived: false,
				outOfService: false
			})
		).data.results;

	const openCoordinatorEditor = (assignment: ClientCoordinatorAssignment | null) => {
		if (!canManageCoordinator) return;
		coordinatorEmployeeName = assignment?.employee_name ?? '';
		coordinatorHasAssignment = assignment !== null;
		const startDate = assignment?.start_date?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
		resetCoordinator({
			data: { employee_id: assignment?.employee_id ?? '', start_date: startDate }
		});
		coordinatorInitial = { employeeId: assignment?.employee_id ?? '', startDate };
		coordinatorError = null;
		coordinatorModalOpen = true;
	};

	function closeCoordinator() {
		if (coordinatorSaving) return;
		coordinatorModalOpen = false;
		resetCoordinator();
		coordinatorEmployeeName = '';
		coordinatorError = null;
	}

	const saveCoordinator = async () => {
		if (!canManageCoordinator || coordinatorSaving || coordinatorUnchanged) return;
		coordinatorSaving = true;
		coordinatorError = null;
		const name = coordinatorEmployeeName;
		try {
			await updateClientCoordinator(clientId, {
				employee_id: $coordinatorForm.employee_id,
				start_date: `${$coordinatorForm.start_date}T00:00:00Z`
			});
			coordinatorModalOpen = false;
			resetCoordinator();
			await refreshCoordinator();
			toast.success(m.coordinator_assigned({ name }));
		} catch (error) {
			coordinatorError = error instanceof Error ? error.message : m.coordinator_save_failed();
		} finally {
			coordinatorSaving = false;
		}
	};

	$effect(() => {
		let active = true;
		rolesLoading = true;
		rolesPromise.then((result: InvolvedEmployeeRolesLoadResult) => {
			if (active) {
				roleCatalog = result.roles;
				rolesLoading = false;
			}
		});
		return () => {
			active = false;
		};
	});

	function openCreate() {
		if (!rolesAvailable || !canCreate) return;
		editing = null;
		memberEmployeeName = '';
		reset({
			data: { employee_id: '', start_date: new Date().toISOString().slice(0, 10), role: '' }
		});
		formError = null;
		modalOpen = true;
	}

	function openEdit(item: ClientInvolvedEmployee) {
		if (!rolesAvailable || item.role === 'coordinator' || !canUpdate) return;
		editing = item;
		memberEmployeeName = item.employee_name;
		reset({
			data: {
				employee_id: item.employee_id,
				start_date: item.start_date.slice(0, 10),
				role: item.role
			}
		});
		formError = null;
		modalOpen = true;
	}

	function resetForm() {
		reset({ data: { employee_id: '', start_date: '', role: '' } });
		formError = null;
		editing = null;
	}

	async function confirmRemoval() {
		if (!pendingRemoval || removing || !canDelete) return;
		removing = true;
		actionError = null;
		const removal = pendingRemoval;
		try {
			if (removal.kind === 'member') {
				await deleteClientInvolvedEmployee(clientId, removal.item.id);
				await refreshTeam();
				toast.success(m.involved_employee_removed({ name: removal.item.employee_name }));
			} else {
				await deleteClientCoordinator(clientId);
				await refreshCoordinator();
				toast.success(m.coordinator_unassigned({ name: removal.assignment.employee_name }));
			}
			pendingRemoval = null;
		} catch (error) {
			const fallback =
				removal.kind === 'member'
					? m.involved_employee_delete_failed()
					: m.coordinator_unassign_failed();
			actionError = error instanceof Error ? error.message : fallback;
			pendingRemoval = null;
		} finally {
			removing = false;
		}
	}

	const iconButton =
		'flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40';
</script>

<svelte:head><title>{m.involved_employees()} | MaiCare</title></svelte:head>

{#snippet avatar(name: string, strong = false)}
	<span
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold {strong
			? 'bg-brand text-white'
			: 'bg-brand/10 text-brand'}"
		aria-hidden="true">{initials(name)}</span
	>
{/snippet}

<section class="space-y-6 pb-12">
	{#await rolesPromise then rolesResult}
		{#if rolesResult.loadError}
			<InlineErrorBanner
				message={rolesResult.loadError}
				onRetry={() => invalidate('app:involved-employee-roles')}
			/>
		{/if}
	{/await}
	{#if actionError}
		<InlineErrorBanner message={actionError} />
	{/if}

	<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
		{#await dataPromise}
			<div class="h-64 animate-pulse rounded-card border border-border bg-surface"></div>
		{:then result}
			{@const groups = groupTeam(result.employees)}
			{@const teamCount = groups.reduce((total, group) => total + group.members.length, 0)}
			<Card title={m.care_team()} count={teamCount} padding="none" as="section">
				{#snippet actions()}
					{#if canCreate}
						<Button size="sm" onclick={openCreate} disabled={!rolesAvailable}>
							<Plus class="h-4 w-4" aria-hidden="true" />
							{m.add_involved_employee()}
						</Button>
					{/if}
				{/snippet}
				{#if result.loadError}
					<div class="p-5">
						<InlineErrorBanner
							message={result.loadError}
							onRetry={() => invalidate(`app:client:${clientId}:involved-employees`)}
						/>
					</div>
				{:else if groups.length === 0}
					<div class="px-5 py-8 text-center">
						<p class="text-sm font-medium text-text">{m.no_involved_employees()}</p>
						<p class="mt-1 text-sm text-text-muted">{m.no_involved_employees_description()}</p>
					</div>
				{:else}
					{#each groups as group (group.label)}
						<h3
							class="border-b border-border/60 bg-bg/60 px-5 py-1.5 text-xs font-medium text-text-muted"
						>
							{group.label}
						</h3>
						<ul class="divide-y divide-border/60 border-b border-border/60 last:border-b-0">
							{#each group.members as item (item.id)}
								<li class="flex items-center gap-3 px-5 py-3">
									{@render avatar(item.employee_name)}
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-medium text-text">{item.employee_name}</p>
										<p class="text-xs text-text-muted" title={roleDescription(item.role)}>
											{m.role_since_date({
												role: roleLabel(item.role),
												date: formatDate(item.start_date)
											})}
										</p>
									</div>
									{#if canUpdate}
										<button
											type="button"
											class={iconButton}
											disabled={!rolesAvailable}
											onclick={() => openEdit(item)}
											aria-label={m.edit_involved_employee_named({ name: item.employee_name })}
											title={m.edit()}
										>
											<Pencil class="h-3.5 w-3.5" aria-hidden="true" />
										</button>
									{/if}
									{#if canDelete}
										<button
											type="button"
											class="{iconButton} hover:text-error-strong"
											onclick={() => (pendingRemoval = { kind: 'member', item })}
											aria-label={m.remove_involved_employee_named({ name: item.employee_name })}
											title={m.remove()}
										>
											<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
										</button>
									{/if}
								</li>
							{/each}
						</ul>
					{/each}
				{/if}
			</Card>
		{/await}

		<Card title={m.coordinator()} as="section">
			{#await coordinatorPromise}
				<div class="h-24 animate-pulse rounded-control bg-border/60"></div>
			{:then coordinatorResult}
				{@const coordinator = coordinatorResult.coordinator}
				{#if coordinatorResult.loadError}
					<InlineErrorBanner
						message={coordinatorResult.loadError}
						onRetry={() => invalidate(`app:client:${clientId}:coordinator`)}
					/>
				{:else}
					{#if coordinator}
						<div class="flex items-center gap-3">
							{@render avatar(coordinator.employee_name, true)}
							<div class="min-w-0">
								<p class="truncate text-sm font-medium text-text">{coordinator.employee_name}</p>
								<p class="text-xs text-text-muted">
									{m.since_date({ date: formatDate(coordinator.start_date) })}
								</p>
							</div>
						</div>
					{:else}
						<p class="text-sm font-medium text-warning-strong">{m.no_coordinator_assigned()}</p>
					{/if}
					<p class="mt-3 text-xs text-text-muted">{m.coordinator_card_hint()}</p>
					{#if canManageCoordinator || (coordinator && canDelete)}
						<div class="mt-4 flex flex-wrap gap-2">
							{#if canManageCoordinator}
								<Button
									variant={coordinator ? 'secondary' : 'primary'}
									size="sm"
									onclick={() => openCoordinatorEditor(coordinator)}
								>
									<UserRoundCog class="h-4 w-4" aria-hidden="true" />
									{coordinator ? m.change_coordinator() : m.assign_coordinator()}
								</Button>
							{/if}
							{#if coordinator && canDelete}
								<Button
									variant="ghost"
									size="sm"
									onclick={() =>
										(pendingRemoval = { kind: 'coordinator', assignment: coordinator })}
									>{m.unassign()}</Button
								>
							{/if}
						</div>
					{/if}
				{/if}
			{/await}
		</Card>
	</div>
</section>

<Modal
	bind:open={modalOpen}
	dismissible={!saving}
	onClose={resetForm}
	title={editing ? m.edit_involved_employee() : m.add_involved_employee()}
	description={m.involved_employee_form_description()}
>
	<form id="involved-employee-form" method="POST" use:enhance class="space-y-4" novalidate>
		{#if formError}<InlineErrorBanner message={formError} />{/if}
		<Combobox
			label={m.employee()}
			value={$form.employee_id}
			bind:displayValue={memberEmployeeName}
			placeholder={m.select_employee_placeholder()}
			searchPlaceholder={m.search_employee_placeholder()}
			loadOptions={loadEmployeeOptions}
			labelFn={employeeLabel}
			valueFn={(employee) => employee.id}
			onchange={(value) => ($form.employee_id = value)}
			error={formatFormError($errors.employee_id)}
		/>
		<DatePicker
			label={m.start_date()}
			bind:value={$form.start_date}
			error={formatFormError($errors.start_date)}
		/>
		<Select
			disabled={!rolesAvailable || saving}
			label={m.role()}
			bind:value={$form.role}
			options={roleCatalog
				.filter((item) => item.role !== 'coordinator')
				.map((item) => ({ value: item.role, label: roleLabel(item.role) }))}
			placeholder={m.select_role_placeholder()}
			error={formatFormError($errors.role)}
		/>
		{#if roleDescription($form.role)}
			<p class="text-xs text-text-muted">{roleDescription($form.role)}</p>
		{/if}
		<div class="flex justify-end gap-2 pt-2">
			<Button
				variant="ghost"
				type="button"
				disabled={saving}
				onclick={() => {
					resetForm();
					modalOpen = false;
				}}>{m.cancel()}</Button
			><Button type="submit" isLoading={saving} disabled={!rolesAvailable}
				>{editing ? m.save_changes() : m.add_involved_employee()}</Button
			>
		</div>
	</form>
</Modal>

<Modal
	bind:open={coordinatorModalOpen}
	dismissible={!coordinatorSaving}
	onClose={closeCoordinator}
	title={coordinatorHasAssignment ? m.change_coordinator() : m.assign_coordinator()}
	description={m.coordinator_editor_description()}
>
	<form method="POST" use:enhanceCoordinator class="space-y-4" novalidate>
		<Combobox
			label={m.employee()}
			bind:value={$coordinatorForm.employee_id}
			bind:displayValue={coordinatorEmployeeName}
			loadOptions={loadEmployeeOptions}
			disabled={coordinatorSaving}
			error={formatFormError($coordinatorErrors.employee_id)}
			labelFn={employeeLabel}
			valueFn={(employee) => employee.id}
			placeholder={m.select_employee_placeholder()}
			searchPlaceholder={m.search_employee_placeholder()}
		/>
		<DatePicker
			label={m.start_date()}
			bind:value={$coordinatorForm.start_date}
			error={formatFormError($coordinatorErrors.start_date)}
		/>
		{#if coordinatorError}<InlineErrorBanner message={coordinatorError} />{/if}
		<div class="flex justify-end gap-2 pt-2">
			<Button variant="ghost" type="button" disabled={coordinatorSaving} onclick={closeCoordinator}
				>{m.cancel()}</Button
			><Button
				type="submit"
				isLoading={coordinatorSaving}
				disabled={!canManageCoordinator || coordinatorUnchanged}>{m.save_changes()}</Button
			>
		</div>
	</form>
</Modal>

<Modal
	open={pendingRemoval !== null}
	size="sm"
	dismissible={!removing}
	onClose={() => (pendingRemoval = null)}
	title={pendingRemoval?.kind === 'coordinator'
		? m.unassign_coordinator_title()
		: m.remove_involved_employee_title()}
	description={pendingRemoval?.kind === 'coordinator'
		? m.unassign_coordinator_description({ name: pendingRemoval.assignment.employee_name })
		: pendingRemoval
			? m.remove_involved_employee_description({
					name: pendingRemoval.item.employee_name,
					role: roleLabel(pendingRemoval.item.role).toLowerCase()
				})
			: ''}
>
	{#snippet footer()}
		<Button variant="ghost" disabled={removing} onclick={() => (pendingRemoval = null)}
			>{m.cancel()}</Button
		>
		<Button variant="destructive" isLoading={removing} onclick={confirmRemoval}>
			{pendingRemoval?.kind === 'coordinator' ? m.unassign() : m.remove()}
		</Button>
	{/snippet}
</Modal>
