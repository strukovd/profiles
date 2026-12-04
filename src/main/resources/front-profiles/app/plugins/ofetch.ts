import { defineNuxtPlugin } from '#app';

/**
 * Плагин обёртка над $fetch, который добавляет базовые настройки для запросов к API
 *
 * + Добавляет префикс к URL (к нужному сервису), иначе в $fetch нужно каждый раз дублировать полный URL
 * + Внедряет токен приложения (api-token), который требует бэк
 * + Внедряет Authorization из localStorage, для авторизованных пользователей
 * + В случае получения ошибки
 *
 * Debounce \ Throttle - ограничивает частоты запросов (только откладывает запрос (антиспам)).
 * Дедупликация -
 * if( IN_FLIGHT_MAP[reqURL] ) return IN_FLIGHT_MAP[reqURL];
 */

const IN_FLIGHT_MAP = new Map<string, Promise<unknown>>();
/**
 * Дедупликация - даём ссылку на уже отправленный промис
 * что бы не дублировать одинаковые запросы
 */
function dedupe<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = IN_FLIGHT_MAP.get(key);
  if (existing) return existing as Promise<T>;
  const p = run().finally(() => IN_FLIGHT_MAP.delete(key));
  IN_FLIGHT_MAP.set(key, p);
  return p;
}

export default defineNuxtPlugin((nuxtApp) => {
	const config = useRuntimeConfig();

	const createApiClient = (baseURL: string) => {
		const fetcher = $fetch.create({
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
	}

	const fetchApi = createApiClient(config.public.API_BASE_URL);

	return {
		provide: {
			fetchApi,
		}
	};
})
