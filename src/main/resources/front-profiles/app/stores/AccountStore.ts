import { defineStore } from 'pinia';
import type { PaymentsResponse } from '~/types/Payments';
import type { AccountData } from '~/types/Facility';


export const useAccountStore = defineStore('account', () => {
	const loading = ref(false);
	const account = ref<string | null>(null);
	const accountData = ref<AccountData | null>(null);
	const error = ref<any>(null);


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

	// Все оплаты (газ и услуги вместе, без type). Без limit payment-handler отдаёт только 20, поэтому передаём с запасом
	const PAYMENTS_LIMIT = 1000;
	async function fetchPayments() {
		return useNuxtApp().$fetchApi<PaymentsResponse>(`/v1/payments/history`, {
			method: 'GET',
			query: {
				account: account.value,
				page: 1,
				limit: PAYMENTS_LIMIT,
			}
		})
			.then((resp) => {
				accountData.value!.payments = resp.data;
				return resp;
			})
			.catch((error: any) => {
				console.error('Ошибка при загрузке платежей:', error);
			});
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
	 * Отмена платежа через шлюз (payment-handler → paymentService.cancelPayment).
	 * Отменяет только платежи текущего месяца и отправляет отмену в РНГ
	 */
	async function cancelPayment(txnId: string) {
		if (!accountData.value) return;
		await useNuxtApp().$fetchApi(`/v1/payments`, {
			method: 'DELETE',
			body: { account: accountData.value.account, txnId },
		});
		await fetchPayments();
	}

	return {
		account,
		loading,
		accountData,
		error,
		prettyType,
		setActiveAccount,
		fetchAccountData,
		deleteReading,
		cancelPayment,
	};
});
