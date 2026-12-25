// payment-handler GET /v1/history: { success, content, pagination }
export type PaymentsResponse = {
	success: boolean;
	message?: string;
	content: PaymentsPayload[];
	pagination?: {
		total: number;
		page: number;
		size: number;
		totalPages: number;
	};
};
export type PaymentsPayload = {
	id: string; // uuid платежа, по нему удаляем (DELETE /v1/{uuid})
	txnId: string;
	service: {
		id: number;
		name: string;
	};
	created: string;
	amount: number;
	type: string;
	supplier: {
		iconLight?: string;
		iconDark?: string;
		name?: string;
	};
};