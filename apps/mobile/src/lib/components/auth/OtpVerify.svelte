<script lang="ts">
	import { Button } from '@repo/ui/components/ui/button';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '@repo/ui/components/ui/card';
	import {
		InputOTP,
		InputOTPGroup,
		InputOTPSlot,
		InputOTPSeparator
	} from '@repo/ui/components/ui/input-otp';
	import { Spinner } from '@repo/ui/components/ui/spinner';
	import { m } from '$lib/paraglide/messages';

	interface Props {
		phone: string;
		onVerify: (code: string) => void;
		onResend: () => void;
		onBack: () => void;
		loading: boolean;
		error: string | null;
		resendCooldown: number;
	}

	let { phone, onVerify, onResend, onBack, loading, error, resendCooldown }: Props = $props();

	let otpValue = $state('');

	function handleComplete() {
		if (otpValue.length === 6 && !loading) {
			onVerify(otpValue);
		}
	}
</script>

<Card class="w-full max-w-sm border-0 shadow-none">
	<CardHeader class="text-center">
		<CardTitle class="text-xl">{m.auth_otp_title()}</CardTitle>
		<CardDescription>{m.auth_otp_description({ phone })}</CardDescription>
	</CardHeader>
	<CardContent class="space-y-6">
		<div class="flex flex-col items-center space-y-2">
			<InputOTP
				maxlength={6}
				bind:value={otpValue}
				onComplete={handleComplete}
				disabled={loading}
			>
				{#snippet children({ cells })}
					<InputOTPGroup>
						{#each cells.slice(0, 3) as cell}
							<InputOTPSlot {cell} />
						{/each}
					</InputOTPGroup>
					<InputOTPSeparator />
					<InputOTPGroup>
						{#each cells.slice(3, 6) as cell}
							<InputOTPSlot {cell} />
						{/each}
					</InputOTPGroup>
				{/snippet}
			</InputOTP>

			{#if loading}
				<div class="text-muted-foreground flex items-center gap-2 text-sm">
					<Spinner />
					{m.auth_otp_verifying()}
				</div>
			{/if}

			{#if error}
				<p class="text-destructive text-sm text-center">{error}</p>
			{/if}
		</div>

		<div class="flex flex-col items-center gap-3">
			{#if resendCooldown > 0}
				<p class="text-muted-foreground text-sm">
					{m.auth_otp_resend_countdown({ seconds: String(resendCooldown) })}
				</p>
			{:else}
				<Button variant="ghost" size="sm" onclick={onResend} disabled={loading}>
					{m.auth_otp_resend()}
				</Button>
			{/if}

			<Button variant="link" size="sm" onclick={onBack} disabled={loading} class="text-muted-foreground">
				{m.auth_otp_back()}
			</Button>
		</div>
	</CardContent>
</Card>
