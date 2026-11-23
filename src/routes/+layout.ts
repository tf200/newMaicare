import { redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import type { LayoutLoad } from './$types';
import { readAuthStorage } from '$lib/state/auth.svelte';
import { deLocalizeUrl, extractLocaleFromUrl, localizeHref } from '$lib/paraglide/runtime';

export const ssr = false;
export const prerender = false;
export const trailingSlash = 'always';

const publicPaths = new Set(['/login', '/register', '/forgot-password', '/2fa']);

const normalizePath = (pathname: string) =>
	pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

export const load: LayoutLoad = ({ url }) => {
	// Check the path without its language prefix (/nl/login is the login page too), and keep
	// the language in redirects, so a Dutch page doesn't bounce to the English one.
	const path = normalizePath(deLocalizeUrl(url).pathname);
	const locale = extractLocaleFromUrl(url);
	const to = (target: string) => localizeHref(target, { locale });

	// The component showcase (/dev/ui) exists only on the local dev server and needs no login.
	if (dev && path.startsWith('/dev/')) {
		return {};
	}
	const { accessToken, requires2fa } = readAuthStorage();

	if (requires2fa && path !== '/2fa') {
		throw redirect(307, to('/2fa'));
	}

	const isAuthenticated = Boolean(accessToken) && !requires2fa;

	if (isAuthenticated && (path === '/' || publicPaths.has(path))) {
		throw redirect(307, to('/dashboard'));
	}

	if (!isAuthenticated && !publicPaths.has(path)) {
		throw redirect(307, to('/login'));
	}

	return {};
};
