<script lang="ts">
	import DataTable, { type DataTableColumn } from '$lib/components/ui/DataTable.svelte';
	import Pagination from '$lib/components/ui/Pagination.svelte';
	import Breadcrumbs from '$lib/components/ui/Breadcrumbs.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Section from '../_showcase/Section.svelte';
	import Specimen from '../_showcase/Specimen.svelte';

	type Row = { id: string; name: string; location: string; status: string; start: string };

	const columns: DataTableColumn[] = [
		{ key: 'name', label: 'Name', sortable: true },
		{ key: 'location', label: 'Location' },
		{ key: 'status', label: 'Status' },
		{ key: 'start', label: 'Start date', align: 'right' }
	];

	const rows: Row[] = [
		['Yara Smit', 'Rotterdam Noord', 'In care', '12-03-2026'],
		['Bram van Dijk', 'Amsterdam Centrum', 'Waiting', '01-09-2026'],
		['Emma Jansen', 'Utrecht Oost', 'In care', '17-05-2025'],
		['Noah Mulder', 'Den Haag', 'Out of care', '02-02-2024'],
		['Sophie de Boer', 'Haarlem', 'In care', '30-10-2026']
	].map(([name, location, status, start], i) => ({ id: String(i), name, location, status, start }));

	let page = $state(1);
	let sortColumn = $state('name');
	let sortDirection = $state<'asc' | 'desc'>('asc');
	let pagerPage = $state(3);
</script>

<Section id="data" title="Tables & navigation" files="ui/DataTable, Pagination, Breadcrumbs, Badge">
	<Specimen label="DataTable: with rows" wide>
		<DataTable
			title="Clients"
			description="All clients across locations"
			{columns}
			{rows}
			rowKey="id"
			bind:currentPage={page}
			pageSize={10}
			{sortColumn}
			{sortDirection}
			onSort={(column, direction) => {
				sortColumn = column;
				sortDirection = direction;
			}}
		/>
	</Specimen>

	<Specimen label="DataTable: loading">
		<DataTable title="Loading" {columns} rows={[]} loading pagination={false} />
	</Specimen>

	<Specimen label="DataTable: empty / error">
		<div class="space-y-4">
			<DataTable
				{columns}
				rows={[]}
				emptyTitle="No clients found"
				emptyDescription="Try another filter."
				pagination={false}
			/>
			<DataTable
				{columns}
				rows={[]}
				error="Could not load clients"
				onRetry={() => {}}
				pagination={false}
			/>
		</div>
	</Specimen>

	<Specimen label="Pagination">
		<Pagination
			currentPage={pagerPage}
			pageSize={10}
			totalCount={184}
			onPageChange={(p) => (pagerPage = p)}
		/>
	</Specimen>

	<Specimen label="Breadcrumbs">
		<Breadcrumbs
			items={[
				{ label: 'Home', href: '/dev/ui' },
				{ label: 'Clients', href: '/dev/ui' },
				{ label: 'Yara Smit' }
			]}
		/>
	</Specimen>
	<Specimen label="Badge (status tones, with and without dot)" wide>
		<div class="flex flex-wrap items-center gap-2">
			<Badge tone="success" dot>In care</Badge>
			<Badge tone="info" dot>Scheduled in</Badge>
			<Badge tone="warning" dot>Waiting list</Badge>
			<Badge tone="error" dot>Scheduled out</Badge>
			<Badge tone="neutral" dot>Out of care</Badge>
			<Badge tone="brand">New</Badge>
		</div>
	</Specimen>
</Section>
