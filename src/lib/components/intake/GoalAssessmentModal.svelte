<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import GoalAssessmentForm from './GoalAssessmentForm.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { Save } from 'lucide-svelte';
	import type { IntakeGoalTopic, CreateIntakeFormGoalsRequest } from '$lib/types/api';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		open: boolean;
		intakeId?: string;
		initialGoals?: IntakeGoalTopic[];
		onSave: (data: CreateIntakeFormGoalsRequest) => Promise<void> | void;
		onCancel: () => void;
	}

	let { open = $bindable(false), intakeId, initialGoals = [], onSave, onCancel }: Props = $props();

	let isSaving = $state(false);
	let currentGoals = $state<IntakeGoalTopic[]>([]);

	$effect(() => {
		if (open) {
			currentGoals = [...initialGoals];
		}
	});

	const handleSave = async () => {
		isSaving = true;
		try {
			const requestData: CreateIntakeFormGoalsRequest = {
				assessments: currentGoals.map((g) => ({
					topic_id: g.topic_id,
					current_level: g.current_level,
					proposed_goals: g.proposed_goals,
					notes: g.notes
				}))
			};
			await onSave(requestData);
			open = false;
		} catch (err) {
			console.error('Failed to save goals:', err);
		} finally {
			isSaving = false;
		}
	};
</script>

<Modal
	bind:open
	title={m.goals_assessments()}
	description={m.assessment_goals_description()}
	size="2xl"
>
	{#snippet footer()}
		<Button variant="ghost" onclick={onCancel}>{m.cancel()}</Button>
		<Button onclick={handleSave} disabled={currentGoals.length === 0} isLoading={isSaving}>
			{#if !isSaving}<Save class="h-4 w-4" aria-hidden="true" />{/if}
			{isSaving ? m.saving() : m.save_goals()}
		</Button>
	{/snippet}

	<GoalAssessmentForm {intakeId} bind:goals={currentGoals} />
</Modal>
