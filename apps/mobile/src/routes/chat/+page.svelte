<script lang="ts">
	import { mobileFetchStream, mobileFetchJSON } from '$lib/api';
	import { getTenantContext } from '$lib/tenant-context';
	import { getCustomerContext } from '$lib/customer-context';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import ChatMessage from '$lib/components/chat/ChatMessage.svelte';
	import ChatInput from '$lib/components/chat/ChatInput.svelte';
	import CalendarSlotPicker from '$lib/components/chat/CalendarSlotPicker.svelte';
	import PaymentForm from '$lib/components/chat/PaymentForm.svelte';
	import { ScrollArea } from '@repo/ui/components/ui/scroll-area';
	import type {
		ChatMessageData,
		StreamEvent,
		CalendarContext,
		CalendarBookParams,
		CalendarService,
		CalendarStaff,
		DepositPaymentInfo,
		PaymentEntry
	} from '$lib/components/chat/types';

	const tenant = getTenantContext();
	const customerCtx = getCustomerContext();

	let messages = $state<ChatMessageData[]>([]);
	let isLoading = $state(false);
	let sessionId = $state<string | null>(null);
	let scrollViewport = $state<HTMLElement | null>(null);

	// ---------------------------------------------------------------------------
	// Calendar state (S04)
	// ---------------------------------------------------------------------------
	let calendarOpen = $state(false);
	let calendarContext = $state<CalendarContext>({
		services: [],
		staff: [],
		preSelected: {}
	});
	/** Incremented when availability should be re-fetched (e.g. after SLOT_CONFLICT). */
	let calendarReloadSignal = $state(0);

	// ---------------------------------------------------------------------------
	// Payment state (S02)
	// ---------------------------------------------------------------------------
	/**
	 * Tracks inline payment forms in the chat.
	 * Each entry corresponds to a deposit-required create_appointment result.
	 * Keyed by entry id; rendered inline after the AI message.
	 */
	let paymentEntries = $state<PaymentEntry[]>([]);

	// Unique message ID counter
	let nextId = 0;
	function genId(): string {
		return `msg-${++nextId}`;
	}

	/**
	 * Welcome message — shown on first load.
	 */
	$effect(() => {
		if (messages.length === 0) {
			messages.push({
				id: genId(),
				role: 'assistant',
				content: m.chat_welcome_greeting(),
				isStreaming: false,
				toolStatuses: []
			});
		}
	});

	/** Auto-scroll to bottom on new messages / streaming content. */
	function scrollToBottom() {
		if (scrollViewport) {
			requestAnimationFrame(() => {
				scrollViewport!.scrollTop = scrollViewport!.scrollHeight;
			});
		}
	}

	// Scroll whenever messages change (new message or content update)
	let scrollTrigger = $derived(
		messages.map((m) => m.content.length + m.toolStatuses.length).join(',')
	);
	$effect(() => {
		scrollTrigger; // track dependency
		scrollToBottom();
	});

	// ---------------------------------------------------------------------------
	// Calendar handlers (S04)
	// ---------------------------------------------------------------------------

	/**
	 * Handle the AI tool result for show_calendar:
	 * extract data and open the calendar drawer.
	 */
	function handleShowCalendarResult(result: unknown) {
		const data = result as {
			dates?: unknown[];
			services?: CalendarService[];
			staff?: CalendarStaff[];
			preSelected?: { serviceId?: string; staffId?: string; date?: string };
		};

		calendarContext = {
			services: data.services ?? [],
			staff: data.staff ?? [],
			preSelected: {
				serviceId: data.preSelected?.serviceId,
				staffId: data.preSelected?.staffId,
				date: data.preSelected?.date
			}
		};
		calendarOpen = true;
	}

	/**
	 * User-initiated calendar open (tap on calendar icon).
	 * Fetches services and staff lists if not already cached.
	 */
	async function handleCalendarButtonTap() {
		// If we already have context from a previous AI call, reuse it
		if (calendarContext.services.length > 0) {
			calendarContext = { ...calendarContext, preSelected: {} };
			calendarOpen = true;
			return;
		}

		try {
			const [services, staff] = await Promise.all([
				mobileFetchJSON<CalendarService[]>(
					'/api/services',
					tenant.id,
					{},
					customerCtx.deviceToken
				),
				mobileFetchJSON<CalendarStaff[]>(
					'/api/staff',
					tenant.id,
					{},
					customerCtx.deviceToken
				)
			]);

			calendarContext = {
				services,
				staff,
				preSelected: {}
			};
			calendarOpen = true;
		} catch (err) {
			console.error('[chat] Failed to load calendar data:', err);
		}
	}

	/**
	 * Handle booking from the calendar slot picker.
	 * Sends a booking instruction to the chat (T03 will implement the actual booking).
	 */
	function handleCalendarBook(params: CalendarBookParams) {
		calendarOpen = false;

		// Format the time for display
		const startTime = new Date(params.startTime);
		const timeStr = startTime.toLocaleTimeString(getLocale(), {
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});

		// Send a user message instructing the AI to create the booking
		const bookingMessage = m.calendar_booking_message({
			serviceName: params.serviceName,
			staffName: params.staffName,
			date: params.date,
			time: timeStr
		});
		handleSend(bookingMessage);
	}

	// ---------------------------------------------------------------------------
	// Payment handlers (S02)
	// ---------------------------------------------------------------------------

	/**
	 * Handle a create_appointment tool result that includes deposit info.
	 * Creates a payment entry to render the PaymentForm inline.
	 */
	function handleDepositRequired(result: Record<string, unknown>) {
		const depositInfo: DepositPaymentInfo = {
			depositRequired: true,
			clientSecret: result.clientSecret as string,
			amount: result.depositAmount as number,
			currency: (result.depositCurrency as string) ?? 'eur',
			depositId: result.depositId as string
		};

		const entry: PaymentEntry = {
			id: `pay-${genId()}`,
			depositInfo,
			state: 'idle'
		};

		paymentEntries = [...paymentEntries, entry];
	}

	/**
	 * Handle successful payment — add a success message to the chat.
	 */
	function handlePaymentComplete(entryId: string, depositId: string) {
		// Update the payment entry state
		paymentEntries = paymentEntries.map((e) =>
			e.id === entryId ? { ...e, state: 'success' as const } : e
		);

		// Add a success message to the chat
		messages.push({
			id: genId(),
			role: 'assistant',
			content: 'Zahlung erfolgreich! Ihre Anzahlung wurde verbucht.',
			isStreaming: false,
			toolStatuses: []
		});
	}

	/**
	 * Handle payment error — show error in the chat.
	 */
	function handlePaymentError(entryId: string, error: string) {
		paymentEntries = paymentEntries.map((e) =>
			e.id === entryId ? { ...e, state: 'error' as const } : e
		);
	}

	/**
	 * Handle sending a user message.
	 * Creates user bubble, streams AI response, updates UI incrementally.
	 */
	async function handleSend(text: string) {
		if (isLoading) return;

		// Add user message
		const userMsg: ChatMessageData = {
			id: genId(),
			role: 'user',
			content: text,
			isStreaming: false,
			toolStatuses: []
		};
		messages.push(userMsg);

		// Add streaming assistant placeholder
		const assistantMsg: ChatMessageData = {
			id: genId(),
			role: 'assistant',
			content: '',
			isStreaming: true,
			toolStatuses: []
		};
		messages.push(assistantMsg);
		isLoading = true;

		try {
			const stream = mobileFetchStream<StreamEvent>('/api/chat', tenant.id, {
				method: 'POST',
				body: JSON.stringify({
					message: text,
					sessionId: sessionId ?? undefined,
					locale: 'de'
				})
			}, customerCtx.deviceToken);

			for await (const event of stream) {
				switch (event.type) {
					case 'session':
						sessionId = event.sessionId;
						break;

					case 'text':
						assistantMsg.content += event.content;
						break;

					case 'tool_call':
						assistantMsg.toolStatuses = [
							...assistantMsg.toolStatuses,
							{ name: event.name, status: 'running' as const }
						];
						break;

					case 'tool_result':
						assistantMsg.toolStatuses = assistantMsg.toolStatuses.map((t) =>
							t.name === event.name ? { ...t, status: 'complete' as const } : t
						);
						// S04: detect show_calendar tool result → open drawer
						if (event.name === 'show_calendar' && event.result) {
							const toolResult = event.result as { success?: boolean; data?: unknown };
							if (toolResult.success && toolResult.data) {
								handleShowCalendarResult(toolResult.data);
							}
						}
						// S04/T03: detect create_appointment SLOT_CONFLICT → signal calendar reload
						if (event.name === 'create_appointment' && event.result) {
							const toolResult = event.result as { success?: boolean; code?: string; data?: Record<string, unknown> };
							if (!toolResult.success && toolResult.code === 'SLOT_CONFLICT') {
								calendarReloadSignal++;
							}
							// S02: detect deposit-required → render PaymentForm inline
							if (toolResult.success && toolResult.data) {
								const data = toolResult.data as Record<string, unknown>;
								if (data.depositRequired === true && data.clientSecret) {
									handleDepositRequired(data);
								}
							}
						}
						break;

					case 'done':
						assistantMsg.isStreaming = false;
						break;

					case 'error':
						assistantMsg.isStreaming = false;
						if (!assistantMsg.content) {
							assistantMsg.content =
								m.chat_error_generic();
						}
						console.error('[chat] Stream error:', event.message, event.code);
						break;
				}
			}
		} catch (err) {
			// Network error or stream failure
			assistantMsg.isStreaming = false;
			assistantMsg.content =
				assistantMsg.content ||
				m.chat_error_connection();
			console.error('[chat] Stream failed:', err);
		} finally {
			isLoading = false;
		}
	}
</script>

<div class="flex h-full flex-col">
	<ScrollArea class="flex-1" bind:viewportRef={scrollViewport} aria-label={m.chat_messages_aria_label()}>
		<div class="flex flex-col gap-1 pb-4 pt-4">
			{#each messages as msg (msg.id)}
				<ChatMessage
					role={msg.role}
					content={msg.content}
					isStreaming={msg.isStreaming}
					toolStatuses={msg.toolStatuses}
				/>
			{/each}

			{#each paymentEntries as entry (entry.id)}
				{#if entry.state !== 'success'}
					<PaymentForm
						clientSecret={entry.depositInfo.clientSecret}
						amount={entry.depositInfo.amount}
						currency={entry.depositInfo.currency}
						depositId={entry.depositInfo.depositId}
						onpaymentcomplete={(depositId) => handlePaymentComplete(entry.id, depositId)}
						onpaymenterror={(error) => handlePaymentError(entry.id, error)}
					/>
				{/if}
			{/each}
		</div>
	</ScrollArea>

	<ChatInput disabled={isLoading} onsend={handleSend} oncalendar={handleCalendarButtonTap} />

	<CalendarSlotPicker
		bind:open={calendarOpen}
		tenantId={tenant.id}
		deviceToken={customerCtx.deviceToken}
		services={calendarContext.services}
		staff={calendarContext.staff}
		locale={getLocale()}
		isAuthenticated={customerCtx.isAuthenticated}
		bookingDisabled={isLoading}
		reloadSignal={calendarReloadSignal}
		preSelectedServiceId={calendarContext.preSelected.serviceId}
		preSelectedStaffId={calendarContext.preSelected.staffId}
		preSelectedDate={calendarContext.preSelected.date}
		onbook={handleCalendarBook}
	/>
</div>
