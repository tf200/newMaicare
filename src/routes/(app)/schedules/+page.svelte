<script lang="ts">
	/* eslint-disable svelte/prefer-svelte-reactivity -- Dates and Maps here are local to pure helpers and $derived blocks, never mutated reactively. */
	import type { PageData } from './$types';
	import { ChevronLeft, ChevronRight, Moon, Plus, Sparkles, X } from 'lucide-svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Combobox from '$lib/components/ui/Combobox.svelte';
	import InlineErrorBanner from '$lib/components/ui/InlineErrorBanner.svelte';
	import AssignEmployeesSheet from '$lib/components/schedules/AssignEmployeesSheet.svelte';
	import AutoGenerateScheduleModal from '$lib/components/schedules/AutoGenerateScheduleModal.svelte';
	import { listEmployees, type EmployeeListItem } from '$lib/api/employees';
	import { getLocationSchedules, listLocations } from '$lib/api/locations';
	import { createSchedules, deleteSchedule } from '$lib/api/schedules';
	import { PERMISSIONS } from '$lib/config/permissions';
	import { getAuthState } from '$lib/state/auth.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { getToastState } from '$lib/state/toast.svelte';
	import type {
		CreateScheduleCustomRequest,
		CreateSchedulePresetRequest,
		LocationScheduleDay,
		LocationScheduleShiftItem,
		LocationShift,
		OrganizationLocation,
		ScheduleRecurrence
	} from '$lib/types/api';

	interface Employee {
		id: string;
		name: string;
		scheduleId: string | null;
	}

	interface ShiftTemplate {
		id: string;
		name: string;
		startTime: string;
		endTime: string;
		isCrossMidnight: boolean;
		/** Passed to the assign sheet: "<dot> text-white <border>". */
		colorClass: string;
		dotClass: string;
		borderClass: string;
	}

	interface ScheduledShift {
		id: string;
		/** Location shift template, or null for a custom time that matches no template. */
		templateId: string | null;
		date: string;
		startTime: string;
		endTime: string;
		employees: Employee[];
	}

	interface RemoveTarget {
		scheduleId: string;
		name: string;
		shiftName: string;
		date: string;
	}

	interface DateRange {
		startDate: string;
		endDate: string;
	}

	let { data }: { data: PageData } = $props();
	const toast = getToastState();
	const auth = getAuthState();
	const canCreate = $derived(auth.hasPermission(PERMISSIONS.SCHEDULE.CREATE));
	const canDelete = $derived(auth.hasPermission(PERMISSIONS.SCHEDULE.DELETE));

	// One calm tone per shift slot (a location has at most four shifts).
	const SHIFT_TONES = [
		{ dot: 'bg-info', border: 'border-info' },
		{ dot: 'bg-warning', border: 'border-warning' },
		{ dot: 'bg-brand', border: 'border-brand' },
		{ dot: 'bg-success', border: 'border-success' }
	] as const;

	let searchedLocationsById = $state<Record<string, OrganizationLocation>>({});
	let locationsById = $derived.by(() => {
		const merged: Record<string, OrganizationLocation> = {};

		for (const location of data.locations) {
			merged[location.id] = location;
		}

		for (const locationId of Object.keys(searchedLocationsById)) {
			merged[locationId] = searchedLocationsById[locationId];
		}

		return merged;
	});
	let selectedLocationId = $state('');
	// Writable: the location picker sets it while typing; it follows the selected location.
	let selectedLocationDisplay = $derived(locationsById[selectedLocationId]?.name ?? '');
	let viewMode = $state<'weekly' | 'monthly'>('weekly');
	let weekOffset = $state(0);
	let monthOffset = $state(0);
	let removeTarget = $state<RemoveTarget | null>(null);
	let removeOpen = $state(false);
	let removeError = $state<string | null>(null);
	const weekdaysShort = [
		m.weekday_mon_short(),
		m.weekday_tue_short(),
		m.weekday_wed_short(),
		m.weekday_thu_short(),
		m.weekday_fri_short(),
		m.weekday_sat_short(),
		m.weekday_sun_short()
	];

	let schedulesLoading = $state(false);
	let schedulesError = $state<string | null>(null);
	let currentShifts = $state<ScheduledShift[]>([]);
	let scheduleFetchNonce = $state(0);
	let scheduleRequestId = 0;
	let employeesLoading = $state(false);
	let employeesLoadError = $state<string | null>(null);
	let locationEmployees = $state<Employee[]>([]);
	let employeeSearchQuery = $state('');
	let employeeFetchNonce = $state(0);
	let employeeRequestId = 0;

	// Assign Employees Side Sheet State
	let assignSheetOpen = $state(false);
	let assignSheetDate = $state('');
	let assignSheetTemplateId = $state<string | null>(null);
	let assignSheetCustom = $state(false);
	let deletingScheduleIds = $state<string[]>([]);
	let autoGenerateModalOpen = $state(false);
	let removing = $derived(
		removeTarget !== null && deletingScheduleIds.includes(removeTarget.scheduleId)
	);

	const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
	const SHIFT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
	const VALID_RECURRENCES: ReadonlySet<ScheduleRecurrence> = new Set([
		'none',
		'end_of_week',
		'end_of_month'
	]);

	let availableEmployees = $derived(locationEmployees);

	function openAssignSheet(date: string, templateId: string | null = null, custom = false) {
		assignSheetDate = date;
		assignSheetTemplateId = templateId;
		assignSheetCustom = custom;
		employeeSearchQuery = '';
		assignSheetOpen = true;
	}

	function isUuid(value: string): boolean {
		return UUID_PATTERN.test(value);
	}

	function isValidShiftDate(value: string): boolean {
		if (!SHIFT_DATE_PATTERN.test(value)) {
			return false;
		}

		const [year, month, day] = value.split('-').map(Number);
		const parsedDate = new Date(Date.UTC(year, month - 1, day));

		return (
			parsedDate.getUTCFullYear() === year &&
			parsedDate.getUTCMonth() === month - 1 &&
			parsedDate.getUTCDate() === day
		);
	}

	function parseDatetime(value: string): Date | null {
		const parsedDate = new Date(value);
		return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
	}

	async function handleAssign(
		isCustom: boolean,
		templateId: string,
		startDatetime: string,
		endDatetime: string,
		employeeIds: string[],
		recurrence: ScheduleRecurrence
	) {
		if (!selectedLocationId || !isUuid(selectedLocationId)) {
			throw new Error('Please select a valid location before assigning employees.');
		}

		if (!VALID_RECURRENCES.has(recurrence)) {
			throw new Error('Selected recurrence is invalid. Please re-open the assignment panel.');
		}

		const normalizedEmployeeIds = employeeIds.map((id) => id.trim());

		if (normalizedEmployeeIds.length === 0) {
			throw new Error('Please select at least one valid employee.');
		}

		if (normalizedEmployeeIds.some((id) => !id || !isUuid(id))) {
			throw new Error('One or more selected employees are invalid. Please reselect and try again.');
		}

		const lowerCaseEmployeeIds = normalizedEmployeeIds.map((id) => id.toLowerCase());
		if (new Set(lowerCaseEmployeeIds).size !== lowerCaseEmployeeIds.length) {
			throw new Error('Duplicate employees are not allowed in a single assignment.');
		}

		let payload: CreateScheduleCustomRequest | CreateSchedulePresetRequest;

		if (isCustom) {
			if (!startDatetime || !endDatetime) {
				throw new Error('Start and end times are required for custom shifts.');
			}

			const parsedStartDatetime = parseDatetime(startDatetime);
			const parsedEndDatetime = parseDatetime(endDatetime);

			if (!parsedStartDatetime || !parsedEndDatetime) {
				throw new Error('Start or end time is invalid. Please choose valid date-times.');
			}

			if (parsedStartDatetime >= parsedEndDatetime) {
				throw new Error('End time must be after start time.');
			}

			payload = {
				employee_ids: normalizedEmployeeIds,
				location_id: selectedLocationId,
				is_custom: true,
				recurrence,
				start_datetime: parsedStartDatetime.toISOString(),
				end_datetime: parsedEndDatetime.toISOString()
			};
		} else {
			if (!templateId || !isUuid(templateId)) {
				throw new Error(
					'This shift template is not yet synced. Please use a saved location shift.'
				);
			}

			if (!assignSheetDate || !isValidShiftDate(assignSheetDate)) {
				throw new Error('Selected date is invalid. Please re-open the assignment panel.');
			}

			payload = {
				employee_ids: normalizedEmployeeIds,
				location_id: selectedLocationId,
				is_custom: false,
				recurrence,
				location_shift_id: templateId,
				shift_date: assignSheetDate
			};
		}

		try {
			await createSchedules(payload);
		} catch (error) {
			throw new Error(
				error instanceof Error && error.message
					? error.message
					: 'Unable to assign employees right now. Please try again.'
			);
		}

		toast.success(m.employees_assigned_success({ count: normalizedEmployeeIds.length }));
		retrySchedulesFetch();
	}

	function askRemove(employee: Employee, shiftName: string, date: string) {
		if (!employee.scheduleId) return;
		removeError = null;
		removeTarget = { scheduleId: employee.scheduleId, name: employee.name, shiftName, date };
		removeOpen = true;
	}

	async function confirmRemove() {
		const target = removeTarget;
		if (!target || deletingScheduleIds.includes(target.scheduleId)) return;
		if (!isUuid(target.scheduleId)) {
			removeError = m.schedules_remove_error();
			return;
		}

		deletingScheduleIds = [...deletingScheduleIds, target.scheduleId];
		removeError = null;

		try {
			await deleteSchedule(target.scheduleId);
			toast.success(m.schedules_removed({ name: target.name }));
			removeOpen = false;
			retrySchedulesFetch();
		} catch (error) {
			removeError =
				error instanceof Error && error.message ? error.message : m.schedules_remove_error();
		} finally {
			deletingScheduleIds = deletingScheduleIds.filter((id) => id !== target.scheduleId);
		}
	}

	function parseDateOnly(dateText: string): Date {
		const [year, month, day] = dateText.split('-').map(Number);
		return new Date(year, month - 1, day);
	}

	function addDays(base: Date, days: number): Date {
		const next = new Date(base);
		next.setDate(next.getDate() + days);
		return next;
	}

	function startOfISOWeek(base: Date): Date {
		const date = new Date(base);
		const day = date.getDay() || 7; // Sunday (0) -> 7
		date.setDate(date.getDate() - (day - 1));
		date.setHours(0, 0, 0, 0);
		return date;
	}

	function formatDateKey(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${year}-${month}-${day}`;
	}

	function normalizeTime(value: string | null | undefined): string {
		if (!value) return '00:00';

		const isoMatch = value.match(/T(\d{2}):(\d{2})(?::\d{2})?/);
		if (isoMatch) {
			return `${isoMatch[1]}:${isoMatch[2]}`;
		}

		const clockMatch = value.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
		if (clockMatch) {
			return `${clockMatch[1]}:${clockMatch[2]}`;
		}

		return '00:00';
	}

	function localClock(value: string): string {
		const time = Date.parse(value);
		if (Number.isNaN(time)) return normalizeTime(value);
		return new Intl.DateTimeFormat('en-GB', {
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		}).format(time);
	}

	function isCrossMidnight(startTime: string, endTime: string): boolean {
		return endTime <= startTime;
	}

	function slugify(value: string): string {
		return value
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '');
	}

	function fallbackTemplateId(
		shiftName: string,
		startTime: string,
		endTime: string,
		slot: number | null,
		index: number
	): string {
		const shiftSlug = slugify(shiftName) || 'shift';
		const startToken = startTime.replace(':', '');
		const endToken = endTime.replace(':', '');
		const slotToken = slot ?? index + 1;
		return `template-${shiftSlug}-${startToken}-${endToken}-slot-${slotToken}`;
	}

	function getTemplateIdFromLocationShift(locationShift: LocationShift, index: number): string {
		const startTime = normalizeTime(locationShift.start_time);
		const endTime = normalizeTime(locationShift.end_time);
		return (
			locationShift.id ??
			fallbackTemplateId(locationShift.shift, startTime, endTime, locationShift.slot ?? null, index)
		);
	}

	function buildShiftSignature(
		shiftName: string | null | undefined,
		startTime: string,
		endTime: string
	): string {
		return `${(shiftName ?? '').trim().toLowerCase()}|${startTime}|${endTime}`;
	}

	function getISOWeek(d: Date): number {
		const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
		const dayNum = date.getUTCDay() || 7;
		date.setUTCDate(date.getUTCDate() + 4 - dayNum);
		const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
		return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
	}

	function getISOWeekYear(d: Date): number {
		const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
		const dayNum = date.getUTCDay() || 7;
		date.setUTCDate(date.getUTCDate() + 4 - dayNum);
		return date.getUTCFullYear();
	}

	function formatDateRange(startDate: string, endDate: string): string {
		if (!startDate || !endDate) return '';
		return new Intl.DateTimeFormat(getLocale(), {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).formatRange(parseDateOnly(startDate), parseDateOnly(endDate));
	}

	function formatLongDate(dateKey: string): string {
		if (!dateKey) return '';
		return parseDateOnly(dateKey).toLocaleDateString(getLocale(), {
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		});
	}

	async function loadLocationOptions(query: string): Promise<OrganizationLocation[]> {
		const response = await listLocations({
			search: query.trim() || undefined,
			pageSize: 20
		});

		if (response.data.results.length > 0) {
			const nextLocations = { ...searchedLocationsById };
			for (const location of response.data.results) {
				nextLocations[location.id] = location;
			}
			searchedLocationsById = nextLocations;
		}

		return response.data.results;
	}

	function retrySchedulesFetch() {
		scheduleFetchNonce += 1;
	}

	function retryEmployeeFetch() {
		employeeFetchNonce += 1;
	}

	function handleGeneratedScheduleSaved() {
		retrySchedulesFetch();
	}

	function handleEmployeeSearchQueryChange(query: string) {
		employeeSearchQuery = query;
	}

	function mapEmployeeOption(employee: EmployeeListItem): Employee {
		const firstName = employee.first_name?.trim() ?? '';
		const lastName = employee.last_name?.trim() ?? '';
		const name = `${firstName} ${lastName}`.trim() || 'Unknown employee';

		return {
			id: employee.id,
			name,
			scheduleId: null
		};
	}

	async function fetchEmployees(searchQuery: string): Promise<Employee[]> {
		const response = await listEmployees({
			page: 1,
			pageSize: 6,
			search: searchQuery || undefined,
			isArchived: false,
			outOfService: false
		});

		const uniqueEmployeesById = new Map<string, Employee>();
		for (const employee of response.data.results) {
			if (!isUuid(employee.id)) continue;
			uniqueEmployeesById.set(employee.id, mapEmployeeOption(employee));
		}

		return Array.from(uniqueEmployeesById.values());
	}

	let firstLocationId = $derived(data.locations[0]?.id ?? '');

	$effect(() => {
		if (!selectedLocationId && firstLocationId) {
			selectedLocationId = firstLocationId;
			return;
		}

		if (selectedLocationId && !locationsById[selectedLocationId] && firstLocationId) {
			selectedLocationId = firstLocationId;
		}
	});

	let selectedLocation = $derived.by(() => locationsById[selectedLocationId] ?? null);

	let sortedLocationShifts = $derived.by(() => {
		const shifts = selectedLocation?.shifts ?? [];
		return [...shifts].sort((left, right) => {
			const leftSlot = left.slot ?? Number.MAX_SAFE_INTEGER;
			const rightSlot = right.slot ?? Number.MAX_SAFE_INTEGER;
			if (leftSlot !== rightSlot) return leftSlot - rightSlot;
			return left.shift.localeCompare(right.shift);
		});
	});

	let templates = $derived.by(() => {
		return sortedLocationShifts.map((shift, index): ShiftTemplate => {
			const startTime = normalizeTime(shift.start_time);
			const endTime = normalizeTime(shift.end_time);
			const id = getTemplateIdFromLocationShift(shift, index);
			const tone =
				SHIFT_TONES[((shift.slot ?? index + 1) - 1 + SHIFT_TONES.length) % SHIFT_TONES.length];

			return {
				id,
				name: shift.shift,
				startTime,
				endTime,
				isCrossMidnight: isCrossMidnight(startTime, endTime),
				colorClass: `${tone.dot} text-white ${tone.border}`,
				dotClass: tone.dot,
				borderClass: tone.border
			};
		});
	});

	let templateById = $derived.by(() => {
		const map = new Map<string, ShiftTemplate>();
		for (const template of templates) {
			map.set(template.id, template);
		}
		return map;
	});

	let templateIdByLocationShiftId = $derived.by(() => {
		const map = new Map<string, string>();

		for (const [index, shift] of sortedLocationShifts.entries()) {
			if (!shift.id) continue;
			map.set(shift.id, getTemplateIdFromLocationShift(shift, index));
		}

		return map;
	});

	let templateIdBySignature = $derived.by(() => {
		const map = new Map<string, string>();

		for (const [index, shift] of sortedLocationShifts.entries()) {
			const startTime = normalizeTime(shift.start_time);
			const endTime = normalizeTime(shift.end_time);
			const signature = buildShiftSignature(shift.shift, startTime, endTime);
			map.set(signature, getTemplateIdFromLocationShift(shift, index));
		}

		return map;
	});

	let weekStart = $derived.by(() => {
		const base = data.baseDate ? parseDateOnly(data.baseDate) : new Date();
		return addDays(startOfISOWeek(base), weekOffset * 7);
	});

	let visibleDays = $derived.by(() => {
		const base = data.baseDate ? parseDateOnly(data.baseDate) : new Date();
		const todayKey = formatDateKey(base);
		return Array.from({ length: 7 }, (_, index) => {
			const date = addDays(weekStart, index);
			const dateKey = formatDateKey(date);
			return {
				date: dateKey,
				dayName: date.toLocaleDateString(getLocale(), { weekday: 'short' }),
				dayNumber: date.getDate(),
				isToday: dateKey === todayKey
			};
		});
	});

	let weeklyRange = $derived.by<DateRange>(() => {
		const start = visibleDays[0]?.date ?? '';
		const end = visibleDays[visibleDays.length - 1]?.date ?? '';
		return { startDate: start, endDate: end };
	});

	let currentMonthDate = $derived.by(() => {
		const base = data.baseDate ? parseDateOnly(data.baseDate) : new Date();
		return new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
	});

	let monthlyDays = $derived.by(() => {
		const year = currentMonthDate.getFullYear();
		const month = currentMonthDate.getMonth();
		const firstDay = new Date(year, month, 1);
		const lastDay = new Date(year, month + 1, 0);

		const startDayOfWeek = firstDay.getDay() || 7;
		const startDate = new Date(firstDay);
		startDate.setDate(startDate.getDate() - (startDayOfWeek - 1));

		const endDayOfWeek = lastDay.getDay() || 7;
		const endDate = new Date(lastDay);
		endDate.setDate(endDate.getDate() + (7 - endDayOfWeek));

		const days = [];
		let current = new Date(startDate);
		const base = data.baseDate ? parseDateOnly(data.baseDate) : new Date();
		const todayKey = formatDateKey(base);

		while (current <= endDate) {
			days.push({
				date: formatDateKey(current),
				dayNumber: current.getDate(),
				dayName: current.toLocaleDateString(getLocale(), { weekday: 'short' }),
				isCurrentMonth: current.getMonth() === month,
				isToday: formatDateKey(current) === todayKey
			});
			current.setDate(current.getDate() + 1);
		}

		return days;
	});

	let monthlyRange = $derived.by<DateRange>(() => {
		const start = monthlyDays[0]?.date ?? '';
		const end = monthlyDays[monthlyDays.length - 1]?.date ?? '';
		return { startDate: start, endDate: end };
	});

	let activeRange = $derived.by(() => (viewMode === 'weekly' ? weeklyRange : monthlyRange));

	let visibleDateRange = $derived.by(() => {
		return formatDateRange(activeRange.startDate, activeRange.endDate);
	});

	function resolveTemplateIdFromScheduleShift(shift: LocationScheduleShiftItem): string | null {
		if (shift.location_shift_id) {
			const templateIdFromLocationShift = templateIdByLocationShiftId.get(shift.location_shift_id);
			if (templateIdFromLocationShift) {
				return templateIdFromLocationShift;
			}
		}

		const signature = buildShiftSignature(
			shift.shift_name,
			normalizeTime(shift.start_time),
			normalizeTime(shift.end_time)
		);

		const fromSignature = templateIdBySignature.get(signature);
		if (fromSignature) {
			return fromSignature;
		}

		if (shift.location_shift_id) {
			return shift.location_shift_id;
		}

		if (shift.shift_name) {
			return `custom-${slugify(shift.shift_name)}-${normalizeTime(shift.start_time)}-${normalizeTime(shift.end_time)}`;
		}

		return null;
	}

	function mapSchedules(days: LocationScheduleDay[]): ScheduledShift[] {
		const groupedShifts = new Map<string, ScheduledShift>();

		for (const day of days) {
			for (const shift of day.shifts) {
				const resolvedId = resolveTemplateIdFromScheduleShift(shift);
				const template = resolvedId ? templateById.get(resolvedId) : undefined;
				// Shifts that match no location template (custom times) used to be dropped;
				// they now go in their own row, grouped by their local clock times.
				const startTime = template?.startTime ?? localClock(shift.start_time);
				const endTime = template?.endTime ?? localClock(shift.end_time);
				const groupKey = template
					? `${day.date}|${template.id}`
					: `${day.date}|custom|${startTime}|${endTime}`;

				let scheduledShift = groupedShifts.get(groupKey);
				if (!scheduledShift) {
					scheduledShift = {
						id: groupKey,
						templateId: template?.id ?? null,
						date: day.date,
						startTime,
						endTime,
						employees: []
					};
					groupedShifts.set(groupKey, scheduledShift);
				}

				const employeeName = `${shift.employee_first_name} ${shift.employee_last_name}`.trim();
				const scheduleId = shift.schedule_id ?? null;
				const employeeId = scheduleId || `${groupKey}-${shift.employee_id}`;

				if (!scheduledShift.employees.some((employee) => employee.id === employeeId)) {
					scheduledShift.employees.push({
						id: employeeId,
						name: employeeName || m.schedules_unknown_employee(),
						scheduleId
					});
				}
			}
		}

		const templateOrder = new Map<string, number>();
		for (const [index, template] of templates.entries()) {
			templateOrder.set(template.id, index);
		}

		return Array.from(groupedShifts.values()).sort((left, right) => {
			if (left.date !== right.date) return left.date.localeCompare(right.date);
			const leftOrder = left.templateId ? (templateOrder.get(left.templateId) ?? 999) : 1000;
			const rightOrder = right.templateId ? (templateOrder.get(right.templateId) ?? 999) : 1000;
			if (leftOrder !== rightOrder) return leftOrder - rightOrder;
			return left.startTime.localeCompare(right.startTime);
		});
	}

	$effect(() => {
		const locationId = selectedLocationId;
		const sheetOpen = assignSheetOpen;
		const searchQuery = employeeSearchQuery.trim();
		const retryCount = employeeFetchNonce;

		void retryCount;

		if (!locationId) {
			employeeRequestId += 1;
			locationEmployees = [];
			employeesLoadError = null;
			employeesLoading = false;
			return;
		}

		if (!sheetOpen) {
			employeeRequestId += 1;
			locationEmployees = [];
			employeesLoadError = null;
			employeesLoading = false;
			return;
		}

		const requestId = ++employeeRequestId;
		employeesLoading = true;
		employeesLoadError = null;

		fetchEmployees(searchQuery)
			.then((employees) => {
				if (requestId !== employeeRequestId) return;
				locationEmployees = employees;
			})
			.catch((error) => {
				if (requestId !== employeeRequestId) return;
				locationEmployees = [];
				employeesLoadError = error instanceof Error ? error.message : 'Failed to load employees.';
			})
			.finally(() => {
				if (requestId !== employeeRequestId) return;
				employeesLoading = false;
			});
	});

	$effect(() => {
		const locationId = selectedLocationId;
		const startDate = activeRange.startDate;
		const endDate = activeRange.endDate;
		const currentViewMode = viewMode;
		const retryCount = scheduleFetchNonce;

		void currentViewMode;
		void retryCount;

		if (!locationId || !startDate || !endDate) {
			currentShifts = [];
			schedulesError = null;
			schedulesLoading = false;
			return;
		}

		const requestId = ++scheduleRequestId;
		schedulesLoading = true;
		schedulesError = null;

		getLocationSchedules(locationId, { startDate, endDate })
			.then((response) => {
				if (requestId !== scheduleRequestId) return;
				currentShifts = mapSchedules(response.data);
			})
			.catch((error) => {
				if (requestId !== scheduleRequestId) return;
				currentShifts = [];
				schedulesError =
					error instanceof Error ? error.message : 'Failed to load schedules for this range.';
			})
			.finally(() => {
				if (requestId !== scheduleRequestId) return;
				schedulesLoading = false;
			});
	});

	let shiftsByTemplateDate = $derived.by(() => {
		const grouped = new Map<string, ScheduledShift>();
		for (const shift of currentShifts) {
			if (shift.templateId) grouped.set(`${shift.templateId}|${shift.date}`, shift);
		}
		return grouped;
	});

	let customShiftsByDate = $derived.by(() => {
		const grouped = new Map<string, ScheduledShift[]>();
		for (const shift of currentShifts) {
			if (shift.templateId) continue;
			grouped.set(shift.date, [...(grouped.get(shift.date) ?? []), shift]);
		}
		return grouped;
	});

	function staffOn(templateId: string, date: string): Employee[] {
		return shiftsByTemplateDate.get(`${templateId}|${date}`)?.employees ?? [];
	}

	let todayKey = $derived(data.baseDate || formatDateKey(new Date()));

	// Past days are history: an empty shift there is not flagged as open.
	function isPast(date: string): boolean {
		return date < todayKey;
	}

	function staffCount(date: string): number {
		return (
			templates.reduce((total, template) => total + staffOn(template.id, date).length, 0) +
			(customShiftsByDate.get(date) ?? []).reduce(
				(total, shift) => total + shift.employees.length,
				0
			)
		);
	}

	function filledCount(date: string): number {
		return templates.filter((template) => staffOn(template.id, date).length > 0).length;
	}

	// "Open" = a location shift with nobody planned. The API has no staffing target per shift.
	let openShiftCount = $derived.by(() => {
		if (schedulesLoading || viewMode !== 'weekly') return 0;
		return visibleDays
			.filter((day) => !isPast(day.date))
			.reduce((total, day) => total + templates.length - filledCount(day.date), 0);
	});

	let shiftsPerDayLabel = $derived(
		templates.length > 0 ? m.schedules_shifts_a_day({ count: templates.length }) : ''
	);

	function goToWeekOf(dateKey: string) {
		const base = data.baseDate ? parseDateOnly(data.baseDate) : new Date();
		const diff = startOfISOWeek(parseDateOnly(dateKey)).getTime() - startOfISOWeek(base).getTime();
		weekOffset = Math.round(diff / (7 * 24 * 60 * 60 * 1000));
		viewMode = 'weekly';
	}

	function goPrevious() {
		if (viewMode === 'weekly') weekOffset -= 1;
		else monthOffset -= 1;
	}

	function goNext() {
		if (viewMode === 'weekly') weekOffset += 1;
		else monthOffset += 1;
	}

	function goCurrent() {
		weekOffset = 0;
		monthOffset = 0;
	}

	let periodTitle = $derived(
		viewMode === 'weekly'
			? m.schedules_week_title({ week: getISOWeek(weekStart), range: visibleDateRange })
			: currentMonthDate.toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' })
	);
</script>

{#snippet locationOption(option: OrganizationLocation)}
	<div class="flex flex-col py-0.5">
		<span class="font-medium text-text">{option.name}</span>
		<span class="text-xs text-text-muted">{option.street} {option.house_number}, {option.city}</span
		>
	</div>
{/snippet}

{#snippet employeeLine(employee: Employee, borderClass: string, shiftName: string, date: string)}
	<li
		class="group/name flex items-center justify-between gap-1 rounded-control border-l-2 bg-bg py-1 pr-1 pl-2 text-xs text-text {borderClass}"
	>
		<span class="line-clamp-2 min-w-0 break-words" title={employee.name}>{employee.name}</span>
		{#if canDelete && employee.scheduleId}
			<button
				type="button"
				class="shrink-0 rounded p-0.5 text-text-muted opacity-0 group-hover/name:opacity-100 hover:bg-surface hover:text-text focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
				onclick={() => askRemove(employee, shiftName, date)}
				aria-label={m.remove_employee_from_shift({ name: employee.name })}
			>
				<X class="h-3 w-3" aria-hidden="true" />
			</button>
		{/if}
	</li>
{/snippet}

<div class="space-y-5">
	<header class="flex flex-wrap items-end justify-between gap-3">
		<div class="min-w-0">
			<h1 class="text-xl font-semibold text-text">{m.schedules_title()}</h1>
			{#if selectedLocation}
				<p class="mt-1 text-sm text-text-muted">
					{[selectedLocation.name, selectedLocation.city, shiftsPerDayLabel]
						.filter(Boolean)
						.join(' · ')}
				</p>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<span class="text-sm text-text-muted">{m.location()}</span>
			<Combobox
				bind:value={selectedLocationId}
				bind:displayValue={selectedLocationDisplay}
				loadOptions={loadLocationOptions}
				labelFn={(location) => location.name}
				valueFn={(location) => location.id}
				item={locationOption}
				placeholder={m.select_location()}
				searchPlaceholder={m.search_locations()}
				className="w-52"
			/>
			{#if canCreate && viewMode === 'weekly'}
				<Button
					variant="secondary"
					onclick={() => (autoGenerateModalOpen = true)}
					disabled={!selectedLocationId}
				>
					<Sparkles class="h-4 w-4" aria-hidden="true" />
					{m.schedules_auto_generate_week()}
				</Button>
			{/if}
		</div>
	</header>

	{#if data.locationsLoadError}
		<InlineErrorBanner title={m.unable_to_load_locations()} message={data.locationsLoadError} />
	{:else if schedulesError}
		<InlineErrorBanner
			title={m.unable_to_load_schedules()}
			message={schedulesError}
			onRetry={retrySchedulesFetch}
		/>
	{/if}

	<div
		class="overflow-hidden rounded-card border border-border bg-surface shadow-sm"
		aria-busy={schedulesLoading}
	>
		<div
			class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-2.5"
		>
			<div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
				<div class="inline-flex items-center rounded-control border border-border bg-surface">
					<button
						type="button"
						onclick={goPrevious}
						aria-label={viewMode === 'weekly' ? m.previous_week() : m.previous_month()}
						class="inline-flex h-8 w-8 items-center justify-center rounded-l-control text-text-muted hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
					>
						<ChevronLeft class="h-4 w-4" aria-hidden="true" />
					</button>
					<button
						type="button"
						onclick={goCurrent}
						class="h-8 border-x border-border px-3 text-sm text-text hover:bg-bg focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
					>
						{viewMode === 'weekly' ? m.schedules_this_week() : m.schedules_this_month()}
					</button>
					<button
						type="button"
						onclick={goNext}
						aria-label={viewMode === 'weekly' ? m.next_week() : m.next_month()}
						class="inline-flex h-8 w-8 items-center justify-center rounded-r-control text-text-muted hover:bg-bg hover:text-text focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
					>
						<ChevronRight class="h-4 w-4" aria-hidden="true" />
					</button>
				</div>
				<h2 class="min-w-0 text-base font-semibold text-text first-letter:uppercase">
					{periodTitle}
				</h2>
				{#if schedulesLoading}
					<span class="text-sm text-text-muted" role="status">{m.schedules_loading()}</span>
				{:else if selectedLocationId && viewMode === 'weekly' && templates.length > 0}
					{#if openShiftCount > 0}
						<Badge tone="warning" dot>{m.schedules_open_count({ count: openShiftCount })}</Badge>
					{:else}
						<Badge tone="success" dot>{m.schedules_all_filled()}</Badge>
					{/if}
				{/if}
			</div>

			<div
				class="inline-flex rounded-control border border-border bg-surface p-0.5"
				role="group"
				aria-label={m.schedules_view()}
			>
				{#each [['weekly', m.week()], ['monthly', m.month()]] as const as [mode, label] (mode)}
					<button
						type="button"
						onclick={() => (viewMode = mode)}
						aria-pressed={viewMode === mode}
						class="rounded-[calc(var(--radius-control)-2px)] px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {viewMode ===
						mode
							? 'bg-bg font-medium text-text'
							: 'text-text-muted hover:text-text'}"
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		{#if !selectedLocationId}
			<p class="px-4 py-10 text-center text-sm text-text-muted">{m.no_location_selected()}</p>
		{:else if templates.length === 0 && viewMode === 'weekly' && currentShifts.length === 0}
			<p class="px-4 py-10 text-center text-sm text-text-muted">{m.no_shift_templates()}</p>
		{:else if viewMode === 'weekly'}
			<div class="overflow-x-auto">
				<div
					class="grid min-w-[57rem] grid-cols-[8rem_repeat(7,minmax(7rem,1fr))] text-sm sm:min-w-[60rem] sm:grid-cols-[11rem_repeat(7,minmax(0,1fr))]"
					role="table"
					aria-label={periodTitle}
				>
					<div class="sticky left-0 z-10 border-b border-border bg-surface" role="columnheader">
						<span class="sr-only">{m.schedules_shift()}</span>
					</div>
					{#each visibleDays as day (day.date)}
						<div
							role="columnheader"
							class="flex items-baseline gap-1 border-b border-l border-border px-3 py-2 {day.isToday
								? 'bg-brand/5'
								: ''}"
						>
							<span class="text-text-muted first-letter:uppercase">{day.dayName}</span>
							<span class="font-semibold {day.isToday ? 'text-brand' : 'text-text'}"
								>{day.dayNumber}</span
							>
							{#if templates.length > 0 && !schedulesLoading}
								<span
									class="ml-auto text-xs text-text-muted tabular-nums"
									title={m.schedules_filled_of({
										filled: filledCount(day.date),
										total: templates.length
									})}>{filledCount(day.date)}/{templates.length}</span
								>
							{/if}
						</div>
					{/each}

					{#each templates as template (template.id)}
						<div
							class="sticky left-0 z-10 border-b border-border bg-surface px-3 py-2.5"
							role="rowheader"
						>
							<div class="flex items-center gap-2 font-medium text-text">
								<span class="h-2 w-2 shrink-0 rounded-full {template.dotClass}" aria-hidden="true"
								></span>
								<span class="min-w-0 truncate" title={template.name}>{template.name}</span>
							</div>
							<div
								class="mt-0.5 flex flex-wrap items-center gap-x-1.5 pl-4 text-xs text-text-muted tabular-nums"
							>
								<span class="whitespace-nowrap">{template.startTime}–{template.endTime}</span>
								{#if template.isCrossMidnight}
									<span class="inline-flex items-center gap-0.5 whitespace-nowrap">
										<Moon class="h-3 w-3" aria-hidden="true" />
										{m.schedules_next_day()}
									</span>
								{/if}
							</div>
						</div>
						{#each visibleDays as day (day.date)}
							{@const names = staffOn(template.id, day.date)}
							<div
								role="cell"
								class="group/cell min-h-20 border-b border-l border-border px-2 py-2 {day.isToday
									? 'bg-brand/5'
									: ''}"
							>
								{#if names.length > 0}
									<ul class="space-y-1">
										{#each names as employee (employee.id)}
											{@render employeeLine(
												employee,
												template.borderClass,
												template.name,
												day.date
											)}
										{/each}
									</ul>
									{#if canCreate}
										<button
											type="button"
											class="mt-1 inline-flex items-center gap-1 rounded px-1 text-xs text-text-muted opacity-0 group-hover/cell:opacity-100 hover:text-brand focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
											aria-label={m.add_employee_to_shift({
												name: template.name,
												date: formatLongDate(day.date)
											})}
											onclick={() => openAssignSheet(day.date, template.id)}
										>
											<Plus class="h-3 w-3" aria-hidden="true" />
											{m.add()}
										</button>
									{/if}
								{:else if !schedulesLoading && isPast(day.date)}
									{#if canCreate}
										<button
											type="button"
											class="inline-flex items-center gap-1 rounded px-1 text-xs text-text-muted opacity-0 group-hover/cell:opacity-100 hover:text-brand focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
											aria-label={m.add_employee_to_shift({
												name: template.name,
												date: formatLongDate(day.date)
											})}
											onclick={() => openAssignSheet(day.date, template.id)}
										>
											<Plus class="h-3 w-3" aria-hidden="true" />
											{m.add()}
										</button>
									{/if}
								{:else if !schedulesLoading}
									{#if canCreate}
										<button
											type="button"
											class="flex w-full items-center gap-1 rounded-control border border-dashed border-warning/50 px-2 py-1 text-xs text-warning-strong hover:bg-warning/10 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
											aria-label={m.add_employee_to_shift({
												name: template.name,
												date: formatLongDate(day.date)
											})}
											onclick={() => openAssignSheet(day.date, template.id)}
										>
											<Plus class="h-3 w-3" aria-hidden="true" />
											{m.schedules_open()}
										</button>
									{:else}
										<span class="px-1 text-xs text-warning-strong">{m.schedules_open()}</span>
									{/if}
								{/if}
							</div>
						{/each}
					{/each}

					<div class="sticky left-0 z-10 bg-surface px-3 py-2.5" role="rowheader">
						<div class="font-medium text-text">{m.schedules_other_times()}</div>
						<div class="mt-0.5 text-xs text-text-muted">{m.schedules_other_times_hint()}</div>
					</div>
					{#each visibleDays as day (day.date)}
						<div
							role="cell"
							class="group/cell border-l border-border px-2 py-2 {day.isToday ? 'bg-brand/5' : ''}"
						>
							<ul class="space-y-1">
								{#each customShiftsByDate.get(day.date) ?? [] as shift (shift.id)}
									{#each shift.employees as employee (employee.id)}
										<li>
											<ul>
												{@render employeeLine(
													employee,
													'border-text-muted',
													`${shift.startTime} – ${shift.endTime}`,
													day.date
												)}
											</ul>
											<span class="pl-2.5 text-xs text-text-muted tabular-nums"
												>{shift.startTime} – {shift.endTime}</span
											>
										</li>
									{/each}
								{/each}
							</ul>
							{#if canCreate}
								<button
									type="button"
									class="mt-1 inline-flex items-center gap-1 rounded px-1 text-xs text-text-muted opacity-0 group-hover/cell:opacity-100 hover:text-brand focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
									aria-label={m.add_shift_on_date({ date: formatLongDate(day.date) })}
									onclick={() => openAssignSheet(day.date, null, true)}
								>
									<Plus class="h-3 w-3" aria-hidden="true" />
									{m.add()}
								</button>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{:else}
			<div class="hidden grid-cols-7 border-b border-border sm:grid">
				{#each weekdaysShort as weekday (weekday)}
					<div class="px-2 py-2 text-sm text-text-muted">{weekday}</div>
				{/each}
			</div>
			<div class="grid grid-cols-1 sm:auto-rows-[minmax(7.5rem,auto)] sm:grid-cols-7">
				{#each monthlyDays as day (day.date)}
					{@const customs = customShiftsByDate.get(day.date) ?? []}
					<div
						class="group/day flex-col border-b border-border px-3 py-2 sm:border-l sm:px-2 sm:[&:nth-child(7n+1)]:border-l-0 {day.isCurrentMonth
							? 'flex'
							: 'hidden bg-bg/50 sm:flex'} {day.isToday ? 'bg-brand/5' : ''}"
					>
						<div class="mb-1 flex items-center justify-between">
							<button
								type="button"
								class="rounded px-1 text-sm hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none {day.isToday
									? 'font-semibold text-brand'
									: day.isCurrentMonth
										? 'text-text'
										: 'text-text-muted'}"
								onclick={() => goToWeekOf(day.date)}
								aria-label={m.schedules_open_week_of({ date: formatLongDate(day.date) })}
							>
								<span class="mr-1 text-text-muted sm:hidden">{day.dayName}</span>{day.dayNumber}
							</button>
							{#if canCreate}
								<button
									type="button"
									class="rounded p-1 text-text-muted hover:bg-bg hover:text-brand focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:opacity-0 sm:group-hover/day:opacity-100"
									aria-label={m.add_shift_on_date({ date: formatLongDate(day.date) })}
									onclick={() => openAssignSheet(day.date, null)}
								>
									<Plus class="h-3.5 w-3.5" aria-hidden="true" />
								</button>
							{/if}
						</div>
						{#if !schedulesLoading && staffCount(day.date) === 0}
							<p class="text-xs text-text-muted">{m.schedules_not_planned()}</p>
						{:else if !schedulesLoading}
							<ul class="space-y-0.5 text-xs">
								{#each templates as template (template.id)}
									{@const names = staffOn(template.id, day.date)}
									<li
										class="flex items-center gap-1.5"
										title={names.map((employee) => employee.name).join(', ')}
									>
										<span
											class="h-1.5 w-1.5 shrink-0 rounded-full {template.dotClass}"
											aria-hidden="true"
										></span>
										<span class="min-w-0 flex-1 truncate text-text-muted">{template.name}</span>
										{#if names.length > 0}
											<span class="text-text tabular-nums">{names.length}</span>
										{:else if isPast(day.date)}
											<span class="text-text-muted">–</span>
										{:else}
											<span class="text-warning-strong">{m.schedules_open()}</span>
										{/if}
									</li>
								{/each}
								{#if customs.length > 0}
									<li class="flex items-center gap-1.5">
										<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-text-muted" aria-hidden="true"
										></span>
										<span class="min-w-0 flex-1 truncate text-text-muted"
											>{m.schedules_other_times()}</span
										>
										<span class="text-text tabular-nums"
											>{customs.reduce((total, shift) => total + shift.employees.length, 0)}</span
										>
									</li>
								{/if}
							</ul>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

<Modal bind:open={removeOpen} title={m.schedules_remove_title()} size="sm" dismissible={!removing}>
	{#if removeTarget}
		<div class="space-y-3 text-sm text-text">
			<p>
				{m.schedules_remove_body({
					name: removeTarget.name,
					shift: removeTarget.shiftName,
					date: formatLongDate(removeTarget.date)
				})}
			</p>
			{#if removeError}
				<InlineErrorBanner message={removeError} onRetry={confirmRemove} />
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		<div class="flex justify-end gap-2">
			<Button variant="ghost" onclick={() => (removeOpen = false)} disabled={removing}
				>{m.cancel()}</Button
			>
			<Button variant="destructive" onclick={confirmRemove} isLoading={removing}>
				{m.remove()}
			</Button>
		</div>
	{/snippet}
</Modal>

<AssignEmployeesSheet
	bind:open={assignSheetOpen}
	date={assignSheetDate}
	locationName={selectedLocationDisplay}
	{templates}
	preselectedTemplateId={assignSheetTemplateId}
	startCustom={assignSheetCustom}
	{availableEmployees}
	{employeesLoading}
	{employeesLoadError}
	onRetryEmployees={retryEmployeeFetch}
	onSearchQueryChange={handleEmployeeSearchQueryChange}
	onAssign={handleAssign}
/>

<AutoGenerateScheduleModal
	bind:open={autoGenerateModalOpen}
	locationId={selectedLocationId}
	locationName={selectedLocationDisplay}
	week={getISOWeek(weekStart)}
	year={getISOWeekYear(weekStart)}
	weekStartDate={formatDateKey(weekStart)}
	onSaved={handleGeneratedScheduleSaved}
/>
