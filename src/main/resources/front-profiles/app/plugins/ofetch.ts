import { defineNuxtPlugin } from '#app';

/**
 * Плагин обёртка над $fetch, который добавляет базовые настройки для запросов к API
 *
 * + Добавляет префикс к URL (к нужному сервису), иначе в $fetch нужно каждый раз дублировать полный URL
 * + Внедряет токен приложения (api-token), который требует бэк
 * + Внедряет Authorization из localStorage, для авторизованных пользователей
 * + В случае получения ошибки
 */

export default defineNuxtPlugin((nuxtApp) => {
	const config = useRuntimeConfig();

	const createApiClient = (baseURL: string) => $fetch.create({
		baseURL,
		onRequest({ options }) {
			if(config.public.API_TOKEN) options.headers.set('api-token', config.public.API_TOKEN);

			if(import.meta.server) return;
			else {
				const token = localStorage.token;
				if (token) {
					options.headers.set('Authorization', `Bearer ${token}`);
				}
			}
		},
		onResponse({ response }) {
			// централизованная обработка
		},
		onResponseError({ response, request, options }) {
			// логика на 401/403/500 и т.п.
			switch (response.status) {
				case 401: // Пользователь не представился
					nuxtApp.$flags.error(`Запрос <code>${options.method} ${request}</code> требует авторизации`, {
						title: `${response.status}. Не авторизован`,
					});
					break;
				case 403: // Пользователь представился, но ему сюда нельзя
					nuxtApp.$flags.error(`
							<div>У данного пользовалтеля нет прав на выполнение данного запроса</div>
							<div><pre><code>${options.method} ${request}</code></pre></div>
						`,
						{
							title: `${response.status}. Нет доступа`,
						}
					);
					break;
			}
		},
	});

	const fetchApi = createApiClient(config.public.API_BASE_URL);
	const fetchFacility = createApiClient(config.public.FACILITY_HANDLER_URL);
	const fetchPaymentHandler = createApiClient(config.public.PAYMENT_HANDLER_URL); // payment-handler напрямую, без шлюза

	return {
		provide: {
			fetchApi,
			fetchFacility,
			fetchPaymentHandler,
		}
	};
})
