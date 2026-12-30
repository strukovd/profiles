/**
 * Текущий пользователь Jira и его права на странице абонента.
 * Данные кладёт плагин (ProfilePage.java) в window.PROFILE_USER, отдельный запрос в Jira не нужен.
 * Вне Jira (npm run dev) объекта нет: прав нет, кнопки удаления скрыты.
 *
 * Права проверяются только тут, на фронте: facility-handler и шлюз их не проверяют
 */
export type ProfileUser = {
	login: string;
	canDeleteReadings: boolean; // admin2, readings-manager
	canDeletePayments: boolean; // admin2, payments-manager
	canEditCounterparty?: boolean; // admin2: редактирование юр. лица
};

declare global {
	interface Window {
		PROFILE_USER?: ProfileUser;
	}
}

const EMPTY_USER: ProfileUser = { login: '', canDeleteReadings: false, canDeletePayments: false, canEditCounterparty: false };

export function useProfileUser(): ProfileUser {
	if (import.meta.server) return EMPTY_USER;
	const user = window.PROFILE_USER;
	if (!user?.login) return EMPTY_USER;
	return user;
}
