export type ComplaintsQuery = {
		account: string;
		assigneeId: string;
		createdById: string;
		branch: `BISHKEK` | `CENTRAL` | `OSH` | `JALALABAD` | `CHUI`;
		subject: `Жалоба на БСГ` | `Жалоба на сотрудника` | `Прочее` | `Тарифы/Прейскурант цен` | `Не восстановили дорожное покрытие после газификации` | `Некорректные начисления` | `Не приносят квитанции` | `Перерасчет начислений` | `Повредили газопровод` | `Предоставление услуг:Разработка ЭЧ` | `Установка/Снятие/Замена БСГ` | `Предоставление услуг СМР, ПНР, Замена БСГ` | `Утечка/ Авария`;
		urgencyLevel: `Срочно` | `Очень срочно` | `Обычная`;
		status: `Новая` | `Просрочено` | `Закрыто` | `В работе`;
		description: string;
		createdDateFrom: string;
		createdDateTo: string;
		page: number;
		size: number;
};
export type ComplaintsResponse = {
	data: ComplaintsPayload[];
	page: string;
	size: string;
	total: number;
};
export type ComplaintFilePayload = {
	id: number;
	originalName: string;
	src: string;
	mimeType: string;
	size: number;
	created: string;
};
export type ComplaintsPayload = {
	id: number;
	account: string;
	subject: string;
	status: string;
	urgencyLevel: string;
	description: string;
	userName: string;
	createdByName: string;
	contactNumber: string;
	subscriberName: string;
	created: string;
	updated: string;
	branchName: string;
	sla: number;
	files?: ComplaintFilePayload[];
};
export type TimelineResponse = {
	data: TimelinePayload[];
	size: number;
}
export type TimelinePayload = {
	id: number;
	date: string;
	type: string;
	title: string;
	comment: string;
}


export const complaints = {
	fetch(query: Partial<ComplaintsQuery> = {}): Promise<ComplaintsResponse> {
		const { $fetchPortalHandler } = useNuxtApp();

		return $fetchPortalHandler<ComplaintsResponse>('/v1/complaints', {
			method: 'GET',
			query
		});
	},

	fetchTimeline(query: Partial<Record<string, any>> = {}): Promise<TimelineResponse> {
		const { $fetchPortalHandler } = useNuxtApp();

		return $fetchPortalHandler<TimelineResponse>('/v1/complaints/timeline', {
			method: 'GET',
			query
		});
	},
};
