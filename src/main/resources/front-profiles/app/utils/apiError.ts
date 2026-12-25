/**
 * Текст ошибки из тела ответа. У сервисов разные форматы:
 *   facility-handler:  { code, result: 'текст' }
 *   payment-handler:   { code, result: { success: false, message: 'текст' } }
 *   шлюз / NestJS:     { statusCode, message: 'текст' | ['текст', ...] }
 */
export function apiErrorMessage(data: unknown): string {
	const d = data as { message?: unknown; result?: unknown } | null | undefined;
	const result = d?.result as { message?: unknown } | string | undefined;
	const message = typeof result === 'string' ? result : (result?.message ?? d?.message);
	if (Array.isArray(message)) return message.join(', ');
	return typeof message === 'string' ? message : '';
}
