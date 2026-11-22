import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { PageLoad } from './$types';

// Component showcase: local dev server only. Production builds answer 404.
export const load: PageLoad = () => {
	if (!dev) {
		error(404, 'Not found');
	}
	return {};
};
