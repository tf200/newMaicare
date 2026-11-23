<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Select from '$lib/components/ui/Select.svelte';
	import { Upload, X, FileText, Image, AlertCircle } from 'lucide-svelte';
	import { AttachmentService } from '$lib/api/attachments';
	import { addClientDocuments } from '$lib/api/clients';
	import { m } from '$lib/paraglide/messages';
	import { getToastState } from '$lib/state/toast.svelte';

	interface FileItem {
		id: string;
		file: File;
		name: string;
		size: number;
		type: string;
		typeLabel: string;
		progress: number;
		status: 'uploading' | 'uploaded' | 'error';
		attachmentId: string | null;
		error: string | null;
	}

	let {
		open = $bindable(false),
		clientId,
		onUploaded
	}: {
		open: boolean;
		clientId: string;
		onUploaded?: () => Promise<void> | void;
	} = $props();
	const toast = getToastState();

	let files = $state<FileItem[]>([]);
	let dragOver = $state(false);
	let isConfirming = $state(false);
	let uploadError = $state<string | null>(null);

	const fileTypeOptions = $derived([
		{ label: m.overview_document_registration_form(), value: 'registration_form' },
		{ label: m.overview_document_intake_form(), value: 'intake_form' },
		{ label: m.overview_document_consent_form(), value: 'consent_form' },
		{ label: m.risk_assessment(), value: 'risk_assessment' },
		{ label: m.overview_document_self_reliance_matrix(), value: 'self_reliance_matrix' },
		{ label: m.overview_document_force_inventory(), value: 'force_inventory' },
		{ label: m.overview_document_care_plan(), value: 'care_plan' },
		{ label: m.overview_document_signaling_plan(), value: 'signaling_plan' },
		{ label: m.overview_document_cooperation_agreement(), value: 'cooperation_agreement' },
		{ label: m.other(), value: 'other' }
	]);

	function formatFileSize(bytes: number): string {
		if (bytes < 1024) return bytes + ' B';
		if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
		return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragOver = false;
		const dropped = e.dataTransfer?.files;
		if (dropped) addFiles(Array.from(dropped));
	}

	function handleFileInput(e: Event) {
		const target = e.target as HTMLInputElement;
		const selected = target.files;
		if (selected) {
			addFiles(Array.from(selected));
			target.value = '';
		}
	}

	function updateFile(id: string, updater: (file: FileItem) => FileItem) {
		files = files.map((file) => (file.id === id ? updater(file) : file));
	}

	async function uploadFile(item: FileItem) {
		try {
			const result = await AttachmentService.fullUploadFlow(item.file, (progress) => {
				updateFile(item.id, (file) => ({ ...file, progress }));
			});

			updateFile(item.id, (file) => ({
				...file,
				progress: 100,
				status: 'uploaded',
				attachmentId: result.file_id,
				error: null
			}));
		} catch (err) {
			updateFile(item.id, (file) => ({
				...file,
				status: 'error',
				error: err instanceof Error ? err.message : m.upload_failed()
			}));
		}
	}

	function addFiles(newFiles: File[]) {
		const newItems: FileItem[] = newFiles.map((f) => ({
			id: Math.random().toString(36).substring(2, 11),
			file: f,
			name: f.name,
			size: f.size,
			type: 'other',
			typeLabel: m.other(),
			progress: 0,
			status: 'uploading',
			attachmentId: null,
			error: null
		}));
		files = [...files, ...newItems];
		for (const item of newItems) {
			void uploadFile(item);
		}
	}

	function removeFile(id: string) {
		files = files.filter((f) => f.id !== id);
	}

	function updateFileType(id: string, type: string) {
		files = files.map((f) =>
			f.id === id
				? {
						...f,
						type,
						typeLabel: fileTypeOptions.find((o) => o.value === type)?.label || m.other()
					}
				: f
		);
	}

	function resetModalState() {
		files = [];
		uploadError = null;
	}

	async function handleConfirm() {
		if (!clientId || files.length === 0) return;

		const uploadedFiles = files.filter((file) => file.status === 'uploaded' && file.attachmentId);
		if (uploadedFiles.length === 0) return;

		isConfirming = true;
		uploadError = null;

		try {
			const documents = uploadedFiles.map((file) => ({
				attachment_id: file.attachmentId!,
				label: file.type
			}));

			await addClientDocuments(clientId, documents);
			try {
				await onUploaded?.();
			} catch (refreshError) {
				console.error('Failed to refresh client documents:', refreshError);
			}
			toast.success(m.client_documents_uploaded_success({ count: uploadedFiles.length }));

			resetModalState();
			open = false;
		} catch (err) {
			uploadError = err instanceof Error ? err.message : m.upload_failed();
		} finally {
			isConfirming = false;
		}
	}

	function handleClose() {
		if (!isConfirming && !files.some((file) => file.status === 'uploading')) {
			resetModalState();
			open = false;
		}
	}

	const uploadingCount = $derived(files.filter((file) => file.status === 'uploading').length);
	const uploadedCount = $derived(files.filter((file) => file.status === 'uploaded').length);
	const failedCount = $derived(files.filter((file) => file.status === 'error').length);
	const canConfirm = $derived(uploadedCount > 0 && uploadingCount === 0 && !isConfirming);
</script>

<Modal
	bind:open
	title={m.upload_client_files()}
	description={m.upload_client_files_description()}
	size="lg"
	dismissible={!isConfirming && uploadingCount === 0}
	onClose={resetModalState}
>
	<div class="space-y-4">
		{#if uploadError}
			<div
				class="rounded-control border border-error/30 bg-error/10 px-4 py-3 text-sm text-error-strong"
				role="alert"
			>
				{uploadError}
			</div>
		{/if}

		<div
			class="relative flex flex-col items-center justify-center rounded-card border-2 border-dashed border-border bg-bg/50 p-6 transition-colors
			{dragOver ? 'border-brand bg-brand/5' : 'hover:border-brand/50'}"
			ondragover={(e) => {
				e.preventDefault();
				dragOver = true;
			}}
			ondragleave={() => (dragOver = false)}
			ondrop={handleDrop}
			role="button"
			tabindex="0"
		>
			<input
				type="file"
				class="absolute inset-0 cursor-pointer opacity-0"
				multiple
				accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx"
				onchange={handleFileInput}
				disabled={isConfirming}
			/>
			<div
				class="flex h-10 w-10 items-center justify-center rounded-control bg-brand/10 text-brand transition-transform {dragOver
					? 'scale-110'
					: ''}"
			>
				<Upload class="h-5 w-5" aria-hidden="true" />
			</div>
			<div class="mt-3 text-center">
				<p class="text-sm font-semibold text-text">
					{dragOver ? m.upload_drop_files_here() : m.upload_drag_files_here()}
				</p>
				<p class="mt-1 text-xs text-text-muted">{m.upload_or_click_to_browse()}</p>
			</div>
			<p class="mt-2 text-xs text-text-muted">{m.upload_allowed_types_hint()}</p>
		</div>

		{#if files.length > 0}
			<div class="space-y-3">
				<p class="text-sm font-medium text-text">
					{m.upload_files_selected({ count: files.length })}
				</p>
				<div class="max-h-[240px] space-y-2 overflow-y-auto">
					{#each files as file (file.id)}
						<div
							class="flex flex-wrap items-center gap-3 rounded-control border border-border bg-surface p-3 sm:flex-nowrap"
						>
							<div
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-bg text-text-muted"
							>
								{#if file.name.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)}
									<Image class="h-5 w-5" />
								{:else}
									<FileText class="h-5 w-5" />
								{/if}
							</div>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-medium text-text">{file.name}</p>
								<div class="space-y-1">
									<p class="text-xs text-text-muted">{formatFileSize(file.size)}</p>
									{#if file.status === 'uploading'}
										<p class="text-xs font-medium text-brand tabular-nums">
											{m.upload_uploading_progress({ progress: file.progress })}
										</p>
										<div class="h-1.5 w-full overflow-hidden rounded-full bg-border">
											<div
												class="h-full bg-brand transition-all duration-300"
												style="width: {file.progress}%"
											></div>
										</div>
									{:else if file.status === 'uploaded'}
										<p class="text-xs font-medium text-success-strong">
											{m.upload_ready_to_confirm()}
										</p>
									{:else if file.error}
										<p class="text-xs font-medium text-error">{file.error}</p>
									{/if}
								</div>
							</div>
							<div class="w-full sm:w-44">
								<Select
									value={file.type}
									options={fileTypeOptions}
									size="sm"
									onchange={(val) => updateFileType(file.id, val)}
								/>
							</div>
							<button
								type="button"
								onclick={() => removeFile(file.id)}
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors hover:bg-error/10 hover:text-error focus-visible:ring-2 focus-visible:ring-error/50 focus-visible:outline-none"
								aria-label="{m.remove_file()}: {file.name}"
								disabled={isConfirming}
							>
								<X class="h-4 w-4" />
							</button>
						</div>
					{/each}
				</div>
			</div>
		{:else}
			<div
				class="flex flex-col items-center justify-center rounded-xl border border-border bg-surface py-8"
			>
				<div class="flex h-12 w-12 items-center justify-center rounded-full bg-border/50">
					<AlertCircle class="h-6 w-6 text-text-subtle" />
				</div>
				<p class="mt-3 text-sm font-medium text-text-muted">{m.upload_no_files_yet()}</p>
				<p class="text-xs text-text-muted">{m.upload_use_drop_zone()}</p>
			</div>
		{/if}
	</div>

	{#snippet footer()}
		<div class="flex flex-wrap items-center justify-between gap-3">
			<p class="text-xs text-text-muted">
				{#if files.length === 0}
					{m.upload_no_files_selected()}
				{:else if uploadingCount > 0}
					{m.upload_still_uploading({ count: uploadingCount })}
				{:else if failedCount > 0 && uploadedCount === 0}
					{m.upload_none_ready()}
				{:else}
					{m.upload_files_ready({ count: uploadedCount })}
				{/if}
			</p>
			<div class="flex gap-3">
				<Button variant="ghost" onclick={handleClose} disabled={isConfirming || uploadingCount > 0}
					>{m.cancel()}</Button
				>
				<Button disabled={!canConfirm} isLoading={isConfirming} onclick={handleConfirm}>
					{#if !isConfirming}<Upload class="h-4 w-4" aria-hidden="true" />{/if}
					{isConfirming
						? m.upload_confirming()
						: uploadedCount > 0
							? m.upload_confirm_count({ count: uploadedCount })
							: m.upload_confirm()}
				</Button>
			</div>
		</div>
	{/snippet}
</Modal>
