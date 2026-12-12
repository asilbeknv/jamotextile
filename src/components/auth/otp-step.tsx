import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatUzPhone } from "@/domain/phone";

/** Second step shared by login and registration: enter the 6-digit code sent to Telegram. */
export function OtpStep({
  action,
  phone,
  next,
  error,
  info,
  devCode,
  extra,
  onBack,
}: {
  action: (form: FormData) => void;
  phone: string;
  next?: string;
  error?: string;
  info?: string;
  devCode?: string;
  /** Extra hidden fields to send back with the code (registration form data). */
  extra?: Record<string, string>;
  onBack: () => void;
}) {
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="intent" value="verify" />
      <input type="hidden" name="phone" value={phone} />
      {next && <input type="hidden" name="next" value={next} />}
      {Object.entries(extra ?? {})
        .filter(([k]) => k !== "phone")
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      <FormMessage error={error} info={!error ? info : undefined} />
      <p className="text-muted">
        Номер: <span className="font-mono text-ink">{formatUzPhone(phone)}</span>{" "}
        <button type="button" onClick={onBack} className="font-semibold text-accent hover:underline">
          изменить
        </button>
      </p>
      <label className="label">
        Код из Telegram
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
          defaultValue={devCode}
          className="field font-mono text-lg tracking-[0.4em]"
        />
      </label>
      {devCode && (
        <p className="rounded-lg border border-dashed border-thread px-3 py-2 text-xs text-muted">
          Режим разработки: Telegram не используется, код <b className="font-mono text-ink">{devCode}</b> подставлен автоматически.
        </p>
      )}
      <SubmitButton variant="primary" pendingLabel="Проверяем…">
        Войти
      </SubmitButton>
    </form>
  );
}
