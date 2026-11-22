<!--
	Employee detail. A plain header, then six cards in two columns: work, access role, contact,
	employment contract, personal details and status. Each detail appears once.
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { KeyRound, Pencil } from 'lucide-svelte';
	import Badge, { type BadgeTone } from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Card from '$lib/components/ui/Card.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import EditEmployeeForm from '$lib/components/forms/EditEmployeeForm.svelte';
	import ResetPasswordModal from '$lib/components/forms/ResetPasswordModal.svelte';
	import { assignEmployeeRole, type EmployeeDetail } from '$lib/api/employees';
	import type { RoleListItem } from '$lib/api/roles';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { getBreadcrumbsState } from '$lib/state/breadcrumbs.svelte';
	import { getToastState } from '$lib/state/toast.svelte';
	import type { EmployeeDetailLoadResult, EmployeeRolesLoadResult } from './+page';

	type Fact = { label: string; value: string | null; href?: string };

	let { data } = $props<{
		data: {
			employeeData: Promise<EmployeeDetailLoadResult>;
			rolesData: Promise<EmployeeRolesLoadResult> | null;
		};
	}>();

	const employeeDataPromise: Promise<EmployeeDetailLoadResult> = $derived(data.employeeData);
	const auth = getAuthState();
	const toast = getToastState();
	const canUpdate = $derived(auth.hasPermission(PERMISSIONS.EMPLOYEE.UPDATE));
	const canAssignRole = $derived(
		data.rolesData !== null && auth.hasPermission(PERMISSIONS.ROLES.ASSIGN)
	);

	let editEmployeeOpen = $state(false);
	let resetPasswordOpen = $state(false);
	let roleModalOpen = $state(false);
	let roleAssignmentId = $state('');
	let roleAssignmentError = $state('');
	let assigningRole = $state(false);

	const getFullName = (employee: EmployeeDetail) =>
		`${employee.first_name} ${employee.last_name}`.trim();
	const getInitials = (employee: EmployeeDetail) =>
		`${employee.first_name[0] ?? ''}${employee.last_name[0] ?? ''}`.toUpperCase();

	let employeeName = $state('');
	$effect(() => {
		let cancelled = false;
		employeeName = '';
		void employeeDataPromise.then((result) => {
			if (!cancelled && result.employee) employeeName = getFullName(result.employee);
		});
		return () => {
			cancelled = true;
		};
	});

	const breadcrumbs = getBreadcrumbsState();
	$effect(() => {
		breadcrumbs.items = [
			{ label: m.breadcrumb_home(), href: '/dashboard' },
			{ label: m.employees(), href: '/employees' },
			{ label: employeeName || m.breadcrumb_employee_detail() }
		];
		return () => {
			breadcrumbs.items = [];
		};
	});

	const intlLocale = () => (getLocale() === 'nl' ? 'nl-NL' : 'en-GB');
	const formatDate = (value: string | null) =>
		value
			? new Intl.DateTimeFormat(intlLocale(), {
					day: 'numeric',
					month: 'short',
					year: 'numeric'
				}).format(new Date(value))
			: null;
	const formatCurrency = (value: number | null) =>
		value == null
			? null
			: new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: 'EUR' }).format(value);

	const genderLabel = (value: string) => {
		if (value === 'male') return m.male();
		if (value === 'female') return m.female();
		if (value === 'other') return m.other();
		return value || null;
	};

	const statusOf = (employee: EmployeeDetail): { label: string; tone: BadgeTone } => {
		if (employee.is_archived) return { label: m.employee_archived(), tone: 'neutral' };
		if (employee.out_of_service) return { label: m.out_of_service(), tone: 'warning' };
		return { label: m.in_service(), tone: 'success' };
	};

	const workFacts = (employee: EmployeeDetail): Fact[] => {
		const managerName = [employee.manager_first_name, employee.manager_last_name]
			.filter(Boolean)
			.join(' ');
		return [
			{ label: m.department(), value: employee.department_name },
			{ label: m.position(), value: employee.position },
			{
				label: m.manager(),
				value: managerName || null,
				href: employee.manager_employee_id
					? resolve('/(app)/employees/[id]', { id: employee.manager_employee_id })
					: undefined
			},
			{ label: m.employee_number(), value: employee.employee_number }
		];
	};

	const contactFacts = (employee: EmployeeDetail): Fact[] => [
		{
			label: m.work_email(),
			value: employee.work_email_address,
			href: employee.work_email_address ? `mailto:${employee.work_email_address}` : undefined
		},
		{
			label: m.work_phone(),
			value: employee.work_phone_number,
			href: employee.work_phone_number ? `tel:${employee.work_phone_number}` : undefined
		},
		{ label: m.private_email(), value: employee.private_email_address },
		{ label: m.private_phone(), value: employee.private_phone_number },
		{ label: m.home_telephone(), value: employee.home_telephone_number }
	];

	const contractFacts = (employee: EmployeeDetail): Fact[] => {
		const start = formatDate(employee.contract_start_date);
		const end = formatDate(employee.contract_end_date);
		let period: string | null = null;
		if (start && end) period = `${start} – ${end}`;
		else if (start) period = m.employment_since_open({ date: start });
		return [
			{ label: m.contract_type(), value: employee.contract_type || null },
			{
				label: m.contract_hours(),
				value:
					employee.contract_hours == null
						? null
						: m.contract_hours_weekly({ hours: String(employee.contract_hours) })
			},
			{ label: m.contract_rate(), value: formatCurrency(employee.contract_rate) },
			{ label: m.employment_period(), value: period }
		];
	};

	const personalFacts = (employee: EmployeeDetail): Fact[] => {
		const street = [
			employee.street,
			`${employee.house_number}${employee.house_number_addition ?? ''}`
		]
			.map((part) => part?.trim())
			.filter(Boolean)
			.join(' ');
		const town = [employee.postal_code, employee.city].filter(Boolean).join(' ');
		return [
			{ label: m.date_of_birth(), value: formatDate(employee.date_of_birth) },
			{ label: m.gender(), value: genderLabel(employee.gender) },
			{ label: m.address(), value: [street, town].filter(Boolean).join(', ') || null },
			{ label: m.bsn(), value: employee.bsn || null }
		];
	};

	const statusFacts = (employee: EmployeeDetail): Fact[] => [
		{
			label: m.employee_service(),
			value: employee.out_of_service ? m.out_of_service() : m.in_service()
		},
		{ label: m.borrowed_equipment(), value: employee.has_borrowed ? m.yes() : m.no() },
		{ label: m.employee_archived(), value: employee.is_archived ? m.yes() : m.no() }
	];

	const openRoleModal = (employee: EmployeeDetail) => {
		roleAssignmentId = employee.role?.id ?? '';
		roleAssignmentError = '';
		roleModalOpen = true;
	};

	async function saveRoleAssignment(employee: EmployeeDetail, roles: EmployeeRolesLoadResult) {
		if (!roleAssignmentId || assigningRole) return;
		assigningRole = true;
		roleAssignmentError = '';
		try {
			await assignEmployeeRole(employee.id, roleAssignmentId);
			await invalidate('app:employees:detail');
			roleModalOpen = false;
			const roleName = roles.roles.find((role) => role.id === roleAssignmentId)?.role_name ?? '';
			toast.success(m.role_assigned_toast({ name: getFullName(employee), role: roleName }));
		} catch (error) {
			roleAssignmentError = error instanceof Error ? error.message : m.failed_assign_role();
		} finally {
			assigningRole = false;
		}
	}
</script>

<svelte:head>
	<title>{employeeName || m.breadcrumb_employee_detail()} | MaiCare</title>
</svelte:head>

{#snippet facts(rows: Fact[])}
	<dl class="divide-y divide-border/60">
		{#each rows as row (row.label)}
			<div class="grid gap-0.5 px-5 py-2.5 text-sm sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:gap-4">
				<dt class="text-text-muted">{row.label}</dt>
				<dd class="min-w-0 break-words">
					{#if row.value && row.href}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- href is resolved above or is mailto/tel -->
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
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

<section class="space-y-6 pb-12">
	{#await employeeDataPromise}
		<div class="flex items-center gap-3">
			<div class="h-12 w-12 animate-pulse rounded-full bg-border/70"></div>
			<div class="h-10 w-72 max-w-full animate-pulse rounded bg-border/70"></div>
		</div>
		<div class="grid gap-6 lg:grid-cols-2">
			<div class="h-56 animate-pulse rounded-card border border-border bg-surface"></div>
			<div class="h-56 animate-pulse rounded-card border border-border bg-surface"></div>
		</div>
	{:then result}
		{#if result.loadError || !result.employee}
			<InlineErrorBanner
				message={result.loadError ?? m.employee_not_found()}
				onRetry={() => invalidate('app:employees:detail')}
			/>
		{:else}
			{@const employee = result.employee}
			{@const status = statusOf(employee)}
			{@const subtitle = [employee.position, employee.department_name, employee.employee_number]
				.filter(Boolean)
				.join(' · ')}

			<header class="flex flex-wrap items-start justify-between gap-3">
				<div class="flex min-w-0 items-center gap-3">
					<span
						class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-base font-semibold text-brand"
						aria-hidden="true">{getInitials(employee)}</span
					>
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<h1 class="text-xl font-semibold text-text">{getFullName(employee)}</h1>
							<Badge tone={status.tone} dot>{status.label}</Badge>
						</div>
						{#if subtitle}<p class="text-sm text-text-muted">{subtitle}</p>{/if}
					</div>
				</div>
				{#if canUpdate}
					<div class="flex flex-wrap gap-2">
						<Button variant="ghost" size="sm" onclick={() => (resetPasswordOpen = true)}>
							<KeyRound class="h-4 w-4" aria-hidden="true" />
							{m.reset_password()}
						</Button>
						<Button size="sm" onclick={() => (editEmployeeOpen = true)}>
							<Pencil class="h-4 w-4" aria-hidden="true" />
							{m.edit_employee()}
						</Button>
					</div>
				{/if}
			</header>

			<div class="grid items-start gap-6 lg:grid-cols-2">
				<Card title={m.work()} padding="none" as="section"
					>{@render facts(workFacts(employee))}</Card
				>

				<Card title={m.access_role()} as="section">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="min-w-0">
							{#if employee.role}
								<p class="text-sm font-medium text-text">{employee.role.name}</p>
							{:else}
								<p class="text-sm text-text-muted">{m.role_not_assigned()}</p>
							{/if}
							<p class="text-xs text-text-muted">{m.role_hint()}</p>
						</div>
						{#if canAssignRole}
							<Button variant="secondary" size="sm" onclick={() => openRoleModal(employee)}>
								{employee.role ? m.change_role() : m.assign_role()}
							</Button>
						{/if}
					</div>
				</Card>

				<Card title={m.employee_contact()} padding="none" as="section">
					{@render facts(contactFacts(employee))}
				</Card>

				<Card title={m.employment_contract()} padding="none" as="section">
					{@render facts(contractFacts(employee))}
				</Card>

				<Card title={m.employee_personal()} padding="none" as="section">
					{@render facts(personalFacts(employee))}
				</Card>

				<Card title={m.employee_status()} padding="none" as="section">
					{@render facts(statusFacts(employee))}
				</Card>
			</div>

			{#if canUpdate && editEmployeeOpen}
				<EditEmployeeForm
					bind:open={editEmployeeOpen}
					{employee}
					onUpdated={() => invalidate('app:employees:detail')}
				/>
			{/if}
			{#if canUpdate && resetPasswordOpen}
				<ResetPasswordModal
					bind:open={resetPasswordOpen}
					employeeId={employee.id}
					employeeName={getFullName(employee)}
				/>
			{/if}

			{#if canAssignRole && data.rolesData}
				<Modal
					bind:open={roleModalOpen}
					size="sm"
					dismissible={!assigningRole}
					title={employee.role ? m.change_role() : m.assign_role()}
					description={m.employee_role_description()}
				>
					{#await data.rolesData}
						<div class="h-10 animate-pulse rounded-control bg-border/60"></div>
					{:then rolesResult}
						{#if rolesResult.loadError}
							<InlineErrorBanner message={rolesResult.loadError} />
						{:else}
							<Select
								label={m.access_role()}
								value={roleAssignmentId}
								onchange={(value) => (roleAssignmentId = value)}
								placeholder={m.select_role()}
								options={rolesResult.roles.map((role: RoleListItem) => ({
									value: role.id,
									label: role.role_name
								}))}
								error={roleAssignmentError || undefined}
							/>
						{/if}
					{/await}
					{#snippet footer()}
						<Button variant="ghost" disabled={assigningRole} onclick={() => (roleModalOpen = false)}
							>{m.cancel()}</Button
						>
						{#await data.rolesData then rolesResult}
							<Button
								isLoading={assigningRole}
								disabled={!roleAssignmentId || roleAssignmentId === employee.role?.id}
								onclick={() => saveRoleAssignment(employee, rolesResult)}>{m.save()}</Button
							>
						{/await}
					{/snippet}
				</Modal>
			{/if}
		{/if}
	{/await}
</section>
