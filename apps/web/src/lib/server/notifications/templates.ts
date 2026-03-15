/**
 * Notification body templates — localized string generation for all notification types.
 *
 * Supported types: booking_confirmation, reminder_24h, reminder_1h,
 * cancellation, reschedule, new_booking_staff.
 *
 * Supported locales: de (base), en. Unknown locales fall back to de.
 *
 * Params are interpolated via simple string replacement:
 *   {serviceName}, {staffName}, {customerName}, {date}, {time}
 */

export type NotificationType =
	| 'booking_confirmation'
	| 'reminder_24h'
	| 'reminder_1h'
	| 'cancellation'
	| 'reschedule'
	| 'new_booking_staff'
	| 'deposit_confirmation'
	| 'deposit_refunded'
	| 'deposit_forfeited'
	| 'no_show_warning';

export type NotificationParams = {
	serviceName: string;
	staffName: string;
	customerName: string;
	date: string;
	time: string;
	amount?: string;
};

type TemplateEntry = {
	title: string;
	body: string;
};

type LocaleTemplates = Record<NotificationType, TemplateEntry>;

const templates: Record<string, LocaleTemplates> = {
	de: {
		booking_confirmation: {
			title: 'Buchungsbestätigung',
			body: 'Dein Termin für {serviceName} bei {staffName} am {date} um {time} ist bestätigt.'
		},
		reminder_24h: {
			title: 'Terminerinnerung',
			body: 'Erinnerung: Morgen um {time} hast du einen Termin für {serviceName} bei {staffName}.'
		},
		reminder_1h: {
			title: 'Termin in 1 Stunde',
			body: 'In einer Stunde: {serviceName} bei {staffName} um {time}.'
		},
		cancellation: {
			title: 'Termin storniert',
			body: 'Dein Termin für {serviceName} am {date} um {time} wurde storniert.'
		},
		reschedule: {
			title: 'Termin verschoben',
			body: 'Dein Termin für {serviceName} wurde auf den {date} um {time} verschoben.'
		},
		new_booking_staff: {
			title: 'Neue Buchung',
			body: '{customerName} hat einen Termin für {serviceName} am {date} um {time} gebucht.'
		},
		deposit_confirmation: {
			title: 'Anzahlung bestätigt',
			body: 'Deine Anzahlung von {amount} für {serviceName} wurde bestätigt.'
		},
		deposit_refunded: {
			title: 'Anzahlung erstattet',
			body: 'Deine Anzahlung von {amount} für {serviceName} wurde erstattet.'
		},
		deposit_forfeited: {
			title: 'Anzahlung einbehalten',
			body: 'Deine Anzahlung von {amount} für {serviceName} wurde aufgrund einer verspäteten Stornierung einbehalten.'
		},
		no_show_warning: {
			title: 'Hinweis zur Anzahlungspflicht',
			body: 'Aufgrund nicht wahrgenommener Termine ist ab sofort bei jeder neuen Buchung eine Anzahlung erforderlich.'
		}
	},
	en: {
		booking_confirmation: {
			title: 'Booking Confirmed',
			body: 'Your appointment for {serviceName} with {staffName} on {date} at {time} is confirmed.'
		},
		reminder_24h: {
			title: 'Appointment Reminder',
			body: 'Reminder: Tomorrow at {time} you have an appointment for {serviceName} with {staffName}.'
		},
		reminder_1h: {
			title: 'Appointment in 1 Hour',
			body: 'In one hour: {serviceName} with {staffName} at {time}.'
		},
		cancellation: {
			title: 'Appointment Cancelled',
			body: 'Your appointment for {serviceName} on {date} at {time} has been cancelled.'
		},
		reschedule: {
			title: 'Appointment Rescheduled',
			body: 'Your appointment for {serviceName} has been rescheduled to {date} at {time}.'
		},
		new_booking_staff: {
			title: 'New Booking',
			body: '{customerName} booked an appointment for {serviceName} on {date} at {time}.'
		},
		deposit_confirmation: {
			title: 'Deposit Confirmed',
			body: 'Your deposit of {amount} for {serviceName} has been confirmed.'
		},
		deposit_refunded: {
			title: 'Deposit Refunded',
			body: 'Your deposit of {amount} for {serviceName} has been refunded.'
		},
		deposit_forfeited: {
			title: 'Deposit Forfeited',
			body: 'Your deposit of {amount} for {serviceName} was forfeited due to late cancellation.'
		},
		no_show_warning: {
			title: 'Deposit Requirement Notice',
			body: 'Due to missed appointments, a deposit is now required for all future bookings.'
		}
	}
};

function interpolate(template: string, params: NotificationParams): string {
	return template
		.replace(/\{serviceName\}/g, params.serviceName)
		.replace(/\{staffName\}/g, params.staffName)
		.replace(/\{customerName\}/g, params.customerName)
		.replace(/\{date\}/g, params.date)
		.replace(/\{time\}/g, params.time)
		.replace(/\{amount\}/g, params.amount ?? '');
}

/**
 * Generate a localized notification title and body.
 *
 * @param type   - Notification type (e.g. 'booking_confirmation')
 * @param locale - Customer locale (e.g. 'de', 'en'). Falls back to 'de'.
 * @param params - Interpolation parameters
 * @returns { title, body } with all placeholders replaced
 */
export function getNotificationBody(
	type: NotificationType,
	locale: string | null | undefined,
	params: NotificationParams
): { title: string; body: string } {
	// Resolve locale: use provided → fall back to 'de'
	const resolvedLocale = locale && templates[locale] ? locale : 'de';
	const localeTemplates = templates[resolvedLocale];
	const entry = localeTemplates[type];

	return {
		title: interpolate(entry.title, params),
		body: interpolate(entry.body, params)
	};
}
