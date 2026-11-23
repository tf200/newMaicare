<script lang="ts">
	import Button from '$lib/components/ui/Button.svelte';
	import Input from '$lib/components/ui/Input.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import PermissionGuard from '$lib/components/ui/PermissionGuard.svelte';
	import { createLocationShift, updateLocationShift } from '$lib/api/organizations';
	import { PERMISSIONS } from '$lib/config/permissions';
	import type { LocationShift, OrganizationLocation } from '$lib/types/api';
	import { Plus, Trash2, Clock } from 'lucide-svelte';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';
	import { getAuthState } from '$lib/state/auth.svelte';

	interface Props {
		open?: boolean;
		location?: OrganizationLocation | null;
		isFetching?: boolean;
		loadErrorMessage?: string;
		onUpdated?: () => void;
	}

	let {
		open = $bindable(false),
		location = null,
		isFetching = false,
		loadErrorMessage,
		onUpdated
	}: Props = $props();
	const toast = getToastState();
	const auth = getAuthState();

	type ShiftModel = Omit<LocationShift, 'id' | 'location_id'> & {
		id?: string;
		location_id?: string;
	};

	type SavedShift = ShiftModel & { _localId: string };
	type DraftShift = {
		_localId: string;
		data: ShiftModel;
		isSaving: boolean;
		error: string | null;
		isEditing: boolean;
	};

	let savedShifts = $state<SavedShift[]>([]);
	let draftShifts = $state<DraftShift[]>([]);
	let initializedLocationId = $state<string | null>(null);

	$effect(() => {
		if (location && location.id !== initializedLocationId) {
			initializedLocationId = location.id;
			const locationWithShifts = location as OrganizationLocation & { shifts?: ShiftModel[] };
			const initial = locationWithShifts.shifts ?? [];

			savedShifts = initial.map((s: ShiftModel) => ({
				...s,
				_localId: s.id || crypto.randomUUID()
			}));

			draftShifts = savedShifts.map((s) => ({
				_localId: s._localId,
				data: { ...s },
				isSaving: false,
				error: null,
				isEditing: false
			}));
		}
	});

	const handleCancel = () => {
		open = false;
	};

	const toApiTime = (value: string) => (value.length === 5 ? `${value}:00` : value);

	const addShift = () => {
		if (!auth.hasPermission(PERMISSIONS.SHIFT.CREATE)) return;
		if (draftShifts.length >= 4) return;

		const newShift: ShiftModel = {
			shift: '',
			start_time: '08:00',
			end_time: '16:00'
		};

		draftShifts = [
			...draftShifts,
			{
				_localId: crypto.randomUUID(),
				data: newShift,
				isSaving: false,
				error: null,
				isEditing: true
			}
		];
	};

	const removeShift = (localId: string) => {
		if (!auth.hasPermission(PERMISSIONS.SHIFT.CREATE)) return;
		draftShifts = draftShifts.filter((d) => d._localId !== localId);
		savedShifts = savedShifts.filter((s) => s._localId !== localId);
	};

	const saveShift = async (localId: string) => {
		const draft = draftShifts.find((d) => d._localId === localId);
		if (!draft) return;
		const requiredPermission = draft.data.id ? PERMISSIONS.SHIFT.UPDATE : PERMISSIONS.SHIFT.CREATE;
		if (!auth.hasPermission(requiredPermission)) return;
		if (!location?.id) {
			draft.error = m.location_unavailable();
			return;
		}

		if (!draft.data.shift.trim() || !draft.data.start_time || !draft.data.end_time) {
			draft.error = m.fill_all_fields();
			return;
		}
		if (draft.data.start_time >= draft.data.end_time) {
			draft.error = m.shift_end_after_start();
			return;
		}

		draft.error = null;
		draft.isSaving = true;

		const payload = {
			shift: draft.data.shift.trim(),
			start_time: toApiTime(draft.data.start_time),
			end_time: toApiTime(draft.data.end_time)
		};

		try {
			const shiftId = draft.data.id;
			const response = shiftId
				? await updateLocationShift(location.id, shiftId, payload)
				: await createLocationShift(location.id, payload);
			toast.success(shiftId ? m.shift_updated_success() : m.shift_created_success());

			const persistedShift = { ...response.data, _localId: localId };
			const newSavedShifts = [...savedShifts];
			const savedIndex = newSavedShifts.findIndex((s) => s._localId === localId);

			if (savedIndex >= 0) {
				newSavedShifts[savedIndex] = persistedShift;
			} else {
				newSavedShifts.push(persistedShift);
			}

			savedShifts = newSavedShifts;
			draft.data = { ...response.data };
			draft.isEditing = false;
			onUpdated?.();
		} catch (error) {
			draft.error = error instanceof Error ? error.message : m.failed_save_shift();
		} finally {
			draft.isSaving = false;
		}
	};

	const cancelEdit = (localId: string) => {
		const draft = draftShifts.find((d) => d._localId === localId);
		if (!draft) return;

		const saved = savedShifts.find((s) => s._localId === localId);
		if (saved) {
			draft.data = { ...saved };
			draft.isEditing = false;
			draft.error = null;
		} else {
			removeShift(localId);
		}
	};

	const startEdit = (localId: string) => {
		if (!auth.hasPermission(PERMISSIONS.SHIFT.UPDATE)) return;
		const draft = draftShifts.find((d) => d._localId === localId);
		if (draft) draft.isEditing = true;
	};
</script>

<Modal
	bind:open
	title={m.manage_shifts()}
	description={m.manage_shifts_description({
		location: location?.name ?? m.this_location()
	})}
>
	<div class="space-y-6">
		{#if isFetching}
			<div class="rounded-xl border border-border bg-bg px-4 py-3 text-sm text-text-muted">
				{m.loading_location_details()}
			</div>
		{/if}
		{#if loadErrorMessage}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{loadErrorMessage}
			</div>
		{/if}
		<p class="text-sm text-text-muted">{m.shift_save_persisted_notice()}</p>

		{#if location && !isFetching}
			<div class="space-y-3">
				{#if draftShifts.length === 0}
					<div
						class="flex flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border px-4 py-8 text-center"
					>
						<Clock class="h-6 w-6 text-text-subtle" aria-hidden="true" />
						<h3 class="text-sm font-semibold text-text">{m.no_shifts_defined()}</h3>
						<p class="text-sm text-text-muted">{m.add_first_shift_help()}</p>
					</div>
				{:else}
					<ul class="divide-y divide-border rounded-control border border-border">
						{#each draftShifts as draft, i (draft._localId)}
							<li class="px-4 py-3">
								{#if !draft.isEditing}
									<div class="flex items-center justify-between gap-4">
										<div class="min-w-0 flex-1">
											<h4 class="truncate text-sm font-semibold text-text">
												{draft.data.shift || m.shift_number({ number: i + 1 })}
											</h4>
											<p
												class="mt-0.5 flex items-center gap-1.5 text-sm text-text-muted tabular-nums"
											>
												<Clock class="h-3.5 w-3.5" aria-hidden="true" />
												{draft.data.start_time.slice(0, 5)} &ndash; {draft.data.end_time.slice(
													0,
													5
												)}
											</p>
										</div>

										<div class="flex shrink-0 items-center gap-1">
											<PermissionGuard permission={PERMISSIONS.SHIFT.UPDATE}>
												<Button
													type="button"
													variant="secondary"
													size="sm"
													onclick={() => startEdit(draft._localId)}
												>
													{m.edit()}
												</Button>
											</PermissionGuard>
											{#if !draft.data.id}
												<PermissionGuard permission={PERMISSIONS.SHIFT.CREATE}>
													<button
														type="button"
														class="flex h-8 w-8 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-error/10 hover:text-error focus-visible:ring-2 focus-visible:ring-error/50 focus-visible:outline-none"
														onclick={() => removeShift(draft._localId)}
														title={m.remove_shift()}
														aria-label={m.remove_shift()}
													>
														<Trash2 class="h-4 w-4" aria-hidden="true" />
													</button>
												</PermissionGuard>
											{/if}
										</div>
									</div>
								{:else}
									<div class="flex flex-col gap-4 py-1">
										<div class="grid gap-4 sm:grid-cols-2">
											<div class="sm:col-span-2">
												<Input
													label={m.name()}
													placeholder={m.placeholder_shift_name()}
													bind:value={draft.data.shift}
												/>
											</div>
											<Input
												label={m.start()}
												type="time"
												value={draft.data.start_time.slice(0, 5)}
												oninput={(e) => (draft.data.start_time = e.currentTarget.value)}
											/>
											<Input
												label={m.end()}
												type="time"
												value={draft.data.end_time.slice(0, 5)}
												oninput={(e) => (draft.data.end_time = e.currentTarget.value)}
											/>
										</div>

										{#if draft.error}
											<div
												class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
												role="alert"
											>
												{draft.error}
											</div>
										{/if}

										<div class="flex items-center justify-end gap-2">
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onclick={() => cancelEdit(draft._localId)}
											>
												{m.cancel()}
											</Button>
											<Button
												type="button"
												size="sm"
												onclick={() => saveShift(draft._localId)}
												isLoading={draft.isSaving}
											>
												{m.save_shift()}
											</Button>
										</div>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}

				<PermissionGuard permission={PERMISSIONS.SHIFT.CREATE}>
					<Button
						type="button"
						variant="secondary"
						class="w-full"
						onclick={addShift}
						disabled={draftShifts.length >= 4}
					>
						<Plus class="h-4 w-4" aria-hidden="true" />
						{m.add_shift()}
						{draftShifts.length >= 4 ? m.max_shifts_reached() : ''}
					</Button>
				</PermissionGuard>
			</div>
		{/if}
	</div>

	{#snippet footer()}
		<Button variant="secondary" onclick={handleCancel}>{m.close()}</Button>
	{/snippet}
</Modal>
