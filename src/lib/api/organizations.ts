import { api, type ApiRequestOptions } from '$lib/api/client';
import type {
	ApiEnvelope,
	CreateOrganizationRequest,
	CreateLocationRequest,
	GetOrganizationResponse,
	GlobalOrganizationCounts,
	OrganizationListItem,
	OrganizationCounts,
	OrganizationLocation,
	PaginatedResponse,
	UpdateOrganizationRequest,
	UpdateLocationRequest,
	LocationShift
} from '$lib/types/api';

export interface ListOrganizationsParams {
	page?: number;
	pageSize?: number;
	name?: string;
}

export function listOrganizations(
	params: ListOrganizationsParams = {},
	options: ApiRequestOptions = {}
) {
	const searchParams = new URLSearchParams();

	if (params.page) {
		searchParams.set('page', String(params.page));
	}
	if (params.pageSize) {
		searchParams.set('page_size', String(params.pageSize));
	}
	if (params.name) {
		searchParams.set('name', params.name);
	}

	const query = searchParams.toString();
	const endpoint = query ? `/organizations?${query}` : '/organizations';

	return api.get<ApiEnvelope<PaginatedResponse<OrganizationListItem>>>(endpoint, options);
}

export function createOrganization(payload: CreateOrganizationRequest) {
	return api.post<ApiEnvelope<OrganizationListItem>>('/organizations', payload);
}

export function getOrganization(id: string, options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<GetOrganizationResponse>>(`/organizations/${id}`, options);
}

export function updateOrganization(id: string, payload: UpdateOrganizationRequest) {
	return api.put<ApiEnvelope<GetOrganizationResponse>>(`/organizations/${id}`, payload);
}

export function getOrganizationCounts(id: string, options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<OrganizationCounts>>(`/organizations/${id}/counts`, options);
}

export function getGlobalOrganizationCounts(options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<GlobalOrganizationCounts>>('/organizations/count', options);
}

export interface ListOrganizationLocationsParams {
	page?: number;
	pageSize?: number;
	name?: string;
}

export function listOrganizationLocations(
	id: string,
	params: ListOrganizationLocationsParams = {},
	options: ApiRequestOptions = {}
) {
	const searchParams = new URLSearchParams();

	if (params.page) {
		searchParams.set('page', String(params.page));
	}
	if (params.pageSize) {
		searchParams.set('page_size', String(params.pageSize));
	}
	if (params.name) {
		// The API filters location names with the `search` parameter.
		searchParams.set('search', params.name);
	}

	const query = searchParams.toString();
	const endpoint = query
		? `/organizations/${id}/locations?${query}`
		: `/organizations/${id}/locations`;

	return api.get<ApiEnvelope<PaginatedResponse<OrganizationLocation>>>(endpoint, options);
}

export function createOrganizationLocation(id: string, payload: CreateLocationRequest) {
	return api.post<ApiEnvelope<OrganizationLocation>>(`/organizations/${id}/locations`, payload);
}

export function getLocation(id: string, options: ApiRequestOptions = {}) {
	return api.get<ApiEnvelope<OrganizationLocation>>(`/locations/${id}`, options);
}

export function updateLocation(id: string, payload: UpdateLocationRequest) {
	return api.put<ApiEnvelope<OrganizationLocation>>(`/locations/${id}`, payload);
}

export function createLocationShift(
	locationId: string,
	payload: { shift: string; start_time: string; end_time: string }
) {
	return api.post<ApiEnvelope<LocationShift>>(`/locations/${locationId}/shifts`, payload);
}

export function updateLocationShift(
	locationId: string,
	shiftId: string,
	payload: { shift: string; start_time: string; end_time: string }
) {
	return api.put<ApiEnvelope<LocationShift>>(`/locations/${locationId}/shifts/${shiftId}`, payload);
}

export function updateLocationShifts(id: string, shifts: LocationShift[]) {
	return api.post<ApiEnvelope<OrganizationLocation>>(`/locations/${id}/shifts`, shifts);
}
