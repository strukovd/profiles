import { defineStore } from 'pinia';
import type { FlagsModel } from '~/plugins/flag';
import { tariffs as tariffsService } from '~/services/tariffs';
import type { TariffPayload } from '~/types/GapromAppService';

export const useAppStore = defineStore('app', {
	state: () => ({
		flags: [] as FlagsModel[],
		tariffs: null as TariffPayload | null,
	}),
	actions: {
		getTariff(account?: string) {
			if( !account ) return null;
			if( !this.tariffs ) return null;

			return '56789'.includes(String(account).charAt(0))
				? this.tariffs.ulValue
				: this.tariffs.fizValue;
		},
		async ensureTariffs() {
			if (this.tariffs) return this.tariffs;

			const response = await tariffsService.fetch();
			if (response) this.tariffs = response;

			return this.tariffs;
		}
	}
});
