export type EventKind = 'appointment' | 'reminder';

export interface CreateEventReminderMinutesInput {
	minutes_before: number;
	remind_at?: never;
}

export interface CreateEventReminderAtInput {
	minutes_before?: never;
	remind_at: string;
}

export type CreateEventReminderInput = CreateEventReminderMinutesInput | CreateEventReminderAtInput;

export interface CreateEventRequest {
	kind: EventKind;
	title?: string;
	description?: string | null;
	location?: string | null;
	color?: string | null;
	start_at: string;
	end_at: string;
	rrule?: string;
	attendee_employee_ids?: string[];
	attendee_client_ids?: string[];
	reminders?: CreateEventReminderInput[];
}

export interface EventReminderResponse {
	id: string;
	minutes_before: number | null;
	remind_at: string | null;
}

export interface CreateEventResponse {
	id: string;
	kind: EventKind;
	status: string;
	title: string;
	description: string | null;
	location: string | null;
	color: string | null;
	organizer_employee_id: string;
	start_at: string;
	end_at: string;
	rrule: string | null;
	recurring_event_id: string | null;
	recurrence_id: string | null;
	attendee_employee_ids: string[];
	attendee_client_ids: string[];
	reminders: EventReminderResponse[];
	created_at: string;
	updated_at: string;
	work_approval_status?: WorkApprovalStatus;
}

export type EventResponse = CreateEventResponse;

export type EventMutationScope = 'single' | 'series' | 'future';

export interface UpdateEventRequest {
	scope: EventMutationScope;
	recurrence_id?: string;
	title?: string;
	description?: string;
	location?: string;
	color?: string;
	start_at?: string;
	end_at?: string;
	rrule?: string;
	attendee_employee_ids?: string[];
	attendee_client_ids?: string[];
	reminders?: CreateEventReminderInput[];
}

export interface ListEventsRequest {
	start_at: string;
	end_at: string;
	employee_id?: string;
}

export interface EventOccurrenceResponse {
	id: string;
	master_event_id: string | null;
	kind: EventKind;
	title: string;
	description: string | null;
	location: string | null;
	color: string | null;
	start_at: string;
	end_at: string;
	recurrence_id: string | null;
	is_recurring_instance: boolean;
	attendee_employee_ids: string[];
	attendee_client_ids: string[];
	work_approval_status?: WorkApprovalStatus;
}

export type WorkApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface SetEventWorkApprovalRequest {
	status: WorkApprovalStatus;
	recurrence_id?: string | null;
	rejection_reason?: string | null;
}

export interface IDName {
	id: string;
	name: string;
}

export interface ListWorkApprovalQueueRequest {
	start_at: string;
	end_at: string;
	employee_ids?: string[];
	only_ended?: boolean | null;
	/** Only items with this status; `counts` in the response always cover all statuses. */
	status?: WorkApprovalStatus;
	limit?: number;
	offset?: number;
}

export interface WorkApprovalQueueItemResponse {
	event_id: string;
	recurrence_id: string | null;
	start_at: string;
	end_at: string;
	organizer_employee: IDName;
	attendee_employees: IDName[];
	attendee_clients: IDName[];
	work_approval_status: WorkApprovalStatus;
	is_confirmed: boolean;
	title: string;
	description: string | null;
	location: string | null;
	created_at: string;
}

export interface ListWorkApprovalQueueResponse {
	items: WorkApprovalQueueItemResponse[];
	total: number;
	counts: { pending: number; approved: number; rejected: number };
}
