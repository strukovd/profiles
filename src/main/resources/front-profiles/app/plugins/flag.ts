/**
 * $flags - уведомления через встроенные флаги Jira (AJS.flag)
 * Вне Jira (npm run dev) AJS нет, поэтому уведомление пишется в консоль
 */
export type FlagsPlugin = {
	show:		(options: FlagsModel) => void;
	success:	(message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => void;
	info:		(message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => void;
	warn:		(message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => void;
	error:		(message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => void;
}
export type FlagsModel = {
	title?: string;
	message?: string; // html
	type?: 'success' | 'error' | 'warning' | 'info';
	autoclose?: boolean; // по умолчанию закрываются все, кроме ошибок
}
declare module '@vue/runtime-core' {
	interface ComponentCustomProperties {
		$flags: FlagsPlugin;
	}
}
declare module '#app' {
	interface NuxtApp {
		$flags: FlagsPlugin;
	}
}
declare global {
	interface Window {
		AJS?: {
			flag: (options: { type: string; title?: string; body?: string; close?: 'auto' | 'manual' | 'never' }) => unknown;
			contextPath?: () => string; // префикс Jira, если она развёрнута не в корне
		};
	}
}


export default defineNuxtPlugin(() => {
	const flags: FlagsPlugin = {
		show: (params: FlagsModel) => {
			const type = params.type ?? 'info';
			const autoclose = params.autoclose ?? type !== 'error';

			if (!window.AJS?.flag) {
				const log = type === 'error' ? console.error : type === 'warning' ? console.warn : console.info;
				log(`[flag:${type}] ${params.title ?? ''}`, params.message ?? '');
				return;
			}

			window.AJS.flag({
				type,
				title: params.title,
				body: params.message,
				close: autoclose ? 'auto' : 'manual',
			});
		},
		success: (message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => {
			flags.show({ type: 'success', message,  ...params });
		},
		info: (message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => {
			flags.show({ type: 'info',  message,  ...params });
		},
		warn: (message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => {
			flags.show({ type: 'warning',  message,  ...params });
		},
		error: (message: string, params?: Omit<FlagsModel, 'type' | 'message'>) => {
			flags.show({ type: 'error',  message,  ...params });
		},
	};

	return {
		provide: {
			flags,
		}
	};
});
