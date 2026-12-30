import { defineStore } from 'pinia';
import type { PaymentsResponse } from '~/types/Payments';
import type { AccountData } from '~/types/Facility';


export const useAccountStore = defineStore('account', () => {
	const loading = ref(false);
	const account = ref<string | null>(null);
	const accountData = ref<AccountData | null>(null);
	const error = ref<any>(null);
	// Оплаты грузятся отдельным запросом (шлюз), со своим состоянием
	const paymentsLoading = ref(false);
	const paymentsError = ref<string | null>(null);


	const prettyType = computed(() => {
		const accType = String(accountData.value?.type);
		switch( accType ) {
			case "FL":
				return "Физ. лицо";
			case "UL":
				return "Юр. лицо";
			case "":
			case "null":
			case "undefined":
				return "Не указан";
			default:
				return "Не распознан";
		}
	});


	function setActiveAccount(value: string, options: { fetch?: boolean } = { fetch: true }) {
		account.value = value;
		error.value = null;

		if (accountData.value?.account === value) {
			if (options.fetch !== false) fetchAccountData({ force: true });
			return;
		}

		accountData.value = null;
		if (options.fetch !== false) fetchAccountData({ force: true });
	}

	async function fetchAccountData(options: { force?: boolean } = {}) {
		// Убедимся что лс известен
		if (!account.value) {
			accountData.value = null;
			return null;
		}
		// Данные по этому лс уже загружены
		if (!options.force && accountData.value?.account === account.value) {
			return accountData.value;
		}
		// Получаем данные
		loading.value = true;
		error.value = null;
		try {
			const { result: response } = await useNuxtApp().$fetchFacility<{ result: AccountData }>(`/v1/info`, {
				method: 'GET',
				query: {
					account: account.value,
					showApplications: true,
					showReadings: true,
					showContacts: true,
					showBills: true,
					showAgreementData: true,
					showDiagram: true
				}
			});

			if (account.value !== response.account) return null;
			// Повторная загрузка того же абонента (например, после удаления показания): оплаты оставляем, пока грузятся новые
			if (accountData.value?.account === response.account && accountData.value.payments) {
				response.payments = accountData.value.payments;
			}
			accountData.value = response;
			fetchPayments();
			return accountData.value;
		}
		catch (fetchError) {
			error.value = fetchError;
			console.error('Ошибка при загрузке данных аккаунта:', fetchError);
			return null;
		}
		finally {
			loading.value = false;
		}
	}

	// Все оплаты (газ и услуги вместе, без type). payment-handler напрямую: GET /v1/history.
	// Без size отдаёт только 20, поэтому передаём с запасом
	const PAYMENTS_SIZE = 1000;
	const PAYMENTS_TIMEOUT = 30_000; // на медленном интернете не крутим скелетон вечно
	async function fetchPayments() {
		const acc = account.value;
		if (!acc) return;
		const { $fetchPaymentHandler, $flags } = useNuxtApp();

		paymentsLoading.value = true;
		paymentsError.value = null;
		try {
			const resp = await $fetchPaymentHandler<PaymentsResponse>(`/v1/history`, {
				method: 'GET',
				timeout: PAYMENTS_TIMEOUT,
				query: {
					account: acc,
					page: 1,
					size: PAYMENTS_SIZE,
				}
			});
			if (account.value !== acc || !accountData.value) return; // пока грузили, открыли другого абонента
			accountData.value.payments = resp.content ?? [];
		}
		catch (fetchError) {
			if (account.value !== acc) return;
			console.error('Ошибка при загрузке платежей:', fetchError);
			paymentsError.value = paymentsErrorText(fetchError);
			// 401/403 уже показал клиент (plugins/ofetch.ts), остальное — тут
			const status = (fetchError as { response?: { status?: number } })?.response?.status;
			if (status !== 401 && status !== 403) {
				$flags.error(paymentsError.value, { title: 'Оплаты не загрузились' });
			}
		}
		finally {
			if (account.value === acc) paymentsLoading.value = false;
		}
	}

	// Понятный текст ошибки: таймаут / нет связи / ответ сервера
	function paymentsErrorText(fetchError: unknown) {
		const e = fetchError as { name?: string; message?: string; cause?: { name?: string }; response?: { status?: number }; data?: Record<string, unknown> };
		if (!e?.response) {
			const isTimeout = e?.cause?.name === 'TimeoutError' || /timeout/i.test(String(e?.message));
			return isTimeout
				? `Сервер оплат не ответил за ${PAYMENTS_TIMEOUT / 1000} секунд`
				: 'Нет связи с сервером оплат';
		}
		const message = apiErrorMessage(e.data);
		const text = Array.isArray(message) ? message.join(', ') : (typeof message === 'string' ? message : '');
		return `Ошибка сервера оплат (${e.response.status})${text ? `: ${text}` : ''}`;
	}

	/**
	 * Удаление показания (только наши показания, у РНГ/юр. лиц id нет).
	 * facility-handler напрямую: removedBy — логин Jira, facility-handler сверяет его с cwd_user
	 */
	async function deleteReading(id: number) {
		if (!accountData.value) return;
		await useNuxtApp().$fetchFacility(`/v1/readings`, {
			method: 'DELETE',
			body: { account: accountData.value.account, id, removedBy: useProfileUser().login },
		});
		await fetchAccountData({ force: true }); // заново: показания, диаграмма
	}

	/**
	 * Отмена платежа: payment-handler напрямую, DELETE /v1/{uuid}.
	 * Отменяет только платежи текущего месяца и отправляет отмену в РНГ
	 */
	async function cancelPayment(uuid: string) {
		if (!accountData.value) return;
		await useNuxtApp().$fetchPaymentHandler(`/v1/${encodeURIComponent(uuid)}`, { method: 'DELETE' });
		await fetchPayments();
	}

	/**
	 * Изменение данных юр. лица: facility-handler PUT /v1/counterparty.
	 * account — только для поиска. inn не передан — не меняется
	 */
	async function updateCounterparty(data: { name: string; address: string; inn?: string }) {
		if (!accountData.value) return;
		await useNuxtApp().$fetchFacility(`/v1/counterparty`, {
			method: 'PUT',
			body: { account: accountData.value.account, ...data },
		});
		await fetchAccountData({ force: true });
	}

	return {
		account,
		loading,
		accountData,
		error,
		prettyType,
		setActiveAccount,
		fetchAccountData,
		fetchPayments,
		paymentsLoading,
		paymentsError,
		deleteReading,
		cancelPayment,
		updateCounterparty,
	};
});
