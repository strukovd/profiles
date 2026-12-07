import { defineNuxtPlugin, type FetchOptions } from '#app';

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

export type ApiOptions = FetchOptions<'json'> & {
	/** Схлопывать одинаковые запросы, пока первый в полёте. По умолчанию true */
	dedupe?: boolean;
};




function determineKey(type: 'dedupe' | 'cache' | 'debounce' | 'race', options: ApiOptions) {
	switch(type) {
		case 'dedupe':
		case 'cache':
			/* полный ключ */
			return;
		case 'debounce':
			/* метод + путь */
			return;
		case 'race':
			// ничего не считаем, просто достаём поле
			return options.group;
	}
}

export default defineNuxtPlugin((nuxtApp) => {
	const config = useRuntimeConfig();

	const createFetchWrapper = (baseURL: string) => {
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


		const fetcher = $fetch.create({ // createFetchInstance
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

		return function beforefetch<T = unknown>(url: string, options: ApiOptions = {}): Promise<T> {
			if(options.dedupe) {
				const duplicate = getInFlight(url, options);
				if(duplicate) return duplicate;
			}

			const { dedupe = true, ...fetchOptions } = options;
			const key = dedupe ? buildDedupeKey(url, fetchOptions) : null;

			if (key) {
				const existing = IN_FLIGHT_MAP.get(key);
				if (existing) return existing as Promise<T>; // такой уже летит, ждём его
			}

			const promise = fetcher<T>(url, fetchOptions);

			if (key) {
				IN_FLIGHT_MAP.set(key, promise);
				promise
					.finally(() => IN_FLIGHT_MAP.delete(key)) // ответ пришёл или упал, убираем
					.catch(() => {});                     // см. пояснение ниже
			}

			return promise;
		};
	};


	const fetchApi = createFetchWrapper(config.public.API_BASE_URL);

	return {
		provide: {
			fetchApi,
		}
	};
})
