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
	var AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#2563ea"/>'
		+ '<path fill="#fff" d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4"/></svg>'
	);

	function contextPath() {
		return window.AJS && AJS.contextPath ? AJS.contextPath() : '';
	}

	// Поиск абонентов. Пока захардкожено, позже здесь будет запрос в elastic. Возвращает Promise
	function findSubscribers(query) {
		var text = String(query || '').trim().toLowerCase();
		if (text.length < 2) return Promise.resolve([]);

		var subscribers = [
			{ account: '1000001', name: 'Иванов Иван Иванович', address: 'г. Бишкек, ул. Ленина 1, кв. 12' },
			{ account: '1000002', name: 'Петров Пётр Петрович', address: 'г. Бишкек, пр. Чуй 45' },
			{ account: '1000003', name: 'Сидорова Анна Сергеевна', address: 'г. Ош, ул. Курманжан Датки 7' },
			{ account: '5000001', name: 'ОсОО «Тестовая компания»', address: 'г. Бишкек, ул. Токтогула 100' },
		];

		return Promise.resolve(subscribers.filter(function (s) {
			return (s.account + ' ' + s.name + ' ' + s.address).toLowerCase().indexOf(text) !== -1;
		}).slice(0, 5));
	}

	function toSection(subscribers) {
		return {
			id: SECTION_ID,
			name: 'Абоненты',
			items: subscribers.map(function (s) {
				return {
					title: s.name,
					subtitle: s.account + ' · ' + s.address,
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
