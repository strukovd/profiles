/**
 * Секция «Абоненты» в быстром поиске Jira (выпадашка поиска в шапке)
 *
 * Выпадашка заполняется одним REST-запросом /rest/quicksearch/1.0/productsearch/search?q=...,
 * который возвращает массив секций (Запросы, Проекты, ...). Перехватываем этот запрос (XHR и fetch),
 * дожидаемся своих результатов и дописываем в ответ свою секцию, дальше Jira рисует её сама.
 * Если формат ответа неожиданный - отдаём его как есть, поиск Jira не ломаем.
 */
(function () {
	'use strict';

	if (window.__profilesQuickSearch) return; // web-resource может подключиться дважды
	window.__profilesQuickSearch = true;

	var SEARCH_URL = '/rest/quicksearch/1.0/productsearch/search';
	var SECTION_ID = 'quick-search-subscribers';
	var FACILITY_URL = 'http://10.14.188.202:6002/api'; // в facility-handler напрямую
	var FIND_LIMIT = 5;
	var FIND_TIMEOUT = 3000; // мс
	var AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#2563ea"/>'
		+ '<path fill="#fff" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4"/></svg>'
	);

	function contextPath() {
		return window.AJS && AJS.contextPath ? AJS.contextPath() : '';
	}

	// Поиск абонентов в facility-handler (elastic). Возвращает Promise с массивом { account, name, address }
	// Заголовков не шлём, чтобы браузер не делал CORS preflight. Таймаут, чтобы не держать поиск Jira
	function findSubscribers(query) {
		var text = String(query || '').trim();
		if (text.length < 2) return Promise.resolve([]);

		var controller = window.AbortController ? new AbortController() : null;
		var timer = controller && setTimeout(function () { controller.abort(); }, FIND_TIMEOUT);
		var url = FACILITY_URL + '/v1/find?limit=' + FIND_LIMIT + '&search=' + encodeURIComponent(text);

		return originalFetch(url, { signal: controller ? controller.signal : undefined })
			.then(function (response) {
				if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + url);
				return response.json();
			})
			.then(function (body) {
				return body && body.result && Array.isArray(body.result.data) ? body.result.data : [];
			})
			.finally(function () {
				clearTimeout(timer);
			});
	}

	function toSection(subscribers) {
		return {
			id: SECTION_ID,
			name: 'Абоненты',
			items: subscribers.map(function (s) {
				return {
					title: `${s.name} \n${s.address}`,
					subtitle: [s.account, s.address].filter(Boolean).join(' · '),
					avatarUrl: AVATAR,
					url: contextPath() + '/secure/profile/' + encodeURIComponent(s.account),
					favourite: false,
				};
			}),
		};
	}

	// Дописывает секцию абонентов в ответ поиска (текст JSON), возвращает Promise с новым текстом
	function appendSection(responseText, query) {
		var sections;
		try {
			sections = JSON.parse(responseText);
		}
		catch (e) {
			return Promise.resolve(responseText);
		}
		if (!Array.isArray(sections)) {
			console.warn('[profiles] Неожиданный формат ответа быстрого поиска, секция абонентов не добавлена:', sections);
			return Promise.resolve(responseText);
		}

		return findSubscribers(query)
			.then(function (subscribers) {
				if (subscribers.length) sections.push(toSection(subscribers));
				return JSON.stringify(sections);
			})
			.catch(function (error) {
				console.error('[profiles] Ошибка поиска абонентов:', error);
				return responseText;
			});
	}

	function isSearchUrl(url) {
		return String(url).indexOf(SEARCH_URL) !== -1;
	}

	function getQuery(url) {
		try {
			return new URL(String(url), location.href).searchParams.get('q') || '';
		}
		catch (e) {
			return '';
		}
	}


	// ---- fetch ----
	var originalFetch = window.fetch;

	window.fetch = function (input, init) {
		var url = typeof input === 'string' ? input : (input && input.url) || String(input);
		var request = originalFetch.apply(this, arguments);
		if (!isSearchUrl(url)) return request;

		return request.then(function (response) {
			if (!response.ok) return response;
			return response.clone().text()
				.then(function (text) { return appendSection(text, getQuery(url)); })
				.then(function (text) {
					return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
				});
		});
	};


	// ---- XMLHttpRequest (jQuery/AJS.$.ajax) ----
	// Запрос поиска отправляем сами через fetch, а исходный XHR только имитирует ответ:
	// так его обработчики получат ответ уже с нашей секцией, даже если поиск абонентов асинхронный
	var XHR = window.XMLHttpRequest.prototype;
	var originalOpen = XHR.open;
	var originalSend = XHR.send;
	var originalSetRequestHeader = XHR.setRequestHeader;

	XHR.open = function (method, url) {
		this.__profilesSearch = isSearchUrl(url) ? { method: method, url: String(url), headers: {} } : null;
		return originalOpen.apply(this, arguments);
	};

	XHR.setRequestHeader = function (name, value) {
		if (this.__profilesSearch) this.__profilesSearch.headers[name] = value;
		return originalSetRequestHeader.apply(this, arguments);
	};

	XHR.send = function (body) {
		var xhr = this;
		var search = xhr.__profilesSearch;
		if (!search) return originalSend.apply(xhr, arguments);

		var state = { readyState: 1, status: 0, statusText: '', text: '', headers: {}, rawHeaders: '', aborted: false };
		var getters = {
			readyState: function () { return state.readyState; },
			status: function () { return state.status; },
			statusText: function () { return state.statusText; },
			responseText: function () { return state.text; },
			response: function () { return xhr.responseType === 'json' ? JSON.parse(state.text) : state.text; },
			responseURL: function () { return new URL(search.url, location.href).href; },
		};
		Object.keys(getters).forEach(function (name) {
			Object.defineProperty(xhr, name, { configurable: true, get: getters[name] });
		});
		xhr.getAllResponseHeaders = function () { return state.rawHeaders; };
		xhr.getResponseHeader = function (name) {
			var value = state.headers[String(name).toLowerCase()];
			return value === undefined ? null : value;
		};
		xhr.abort = function () {
			if (state.aborted || state.readyState === 4) return;
			state.aborted = true;
			state.readyState = 4;
			fire('readystatechange');
			fire('abort');
			fire('loadend');
		};

		function fire(type) {
			xhr.dispatchEvent(new Event(type));
		}

		originalFetch(search.url, { method: search.method, headers: search.headers, body: body, credentials: 'same-origin' })
			.then(function (response) {
				var rawHeaders = [];
				response.headers.forEach(function (value, name) {
					state.headers[name.toLowerCase()] = value;
					rawHeaders.push(name + ': ' + value);
				});
				state.rawHeaders = rawHeaders.join('\r\n');

				return response.text()
					.then(function (text) { return response.ok ? appendSection(text, getQuery(search.url)) : text; })
					.then(function (text) {
						if (state.aborted) return;
						state.status = response.status;
						state.statusText = response.statusText;
						state.text = text;
						state.readyState = 4;
						fire('readystatechange');
						fire('load');
						fire('loadend');
					});
			})
			.catch(function () {
				if (state.aborted) return;
				state.readyState = 4;
				fire('readystatechange');
				fire('error');
				fire('loadend');
			});
	};
})();
