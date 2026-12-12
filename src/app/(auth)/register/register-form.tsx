"use client";

import { useActionState, useState } from "react";
import { registerCompany, type RegisterState } from "@/server/actions/customer-auth";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { OtpStep } from "@/components/auth/otp-step";

export function RegisterForm() {
  const [state, action] = useActionState(registerCompany, { step: "phone" } as RegisterState);
  const [editing, setEditing] = useState(false);

  if (state.step === "code" && !editing) {
    return (
      <OtpStep
        action={action}
        phone={state.phone!}
        extra={state.fields}
        devCode={state.devCode}
        info={state.info}
        error={state.error}
        onBack={() => setEditing(true)}
      />
    );
  }

  const f = state.fields ?? {};
  return (
    <form
      action={(form) => {
        setEditing(false);
        action(form);
      }}
      className="flex flex-col gap-4"
    >
      <FormMessage error={state.step === "phone" ? state.error : undefined} />
      <label className="label">
        <span>
          Название компании <span className="font-normal text-muted/80">(необязательно)</span>
        </span>
        <input name="company" maxLength={120} placeholder="ООО «Название»" defaultValue={f.company} className="field" />
      </label>
      <label className="label">
        Ваше имя
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={f.name} className="field" />
      </label>
      <label className="label">
        Телефон (привязанный к Telegram)
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="+998 90 123-45-67"
          defaultValue={f.phone ?? "+998 "}
          className="field"
        />
      </label>
      <SubmitButton variant="primary" pendingLabel="Отправляем код…">
        Получить код в Telegram
      </SubmitButton>
      <p className="text-xs text-muted">
        Менеджер JAMO подтвердит компанию. До этого можно оформлять заявки — в работу они уйдут после подтверждения.
      </p>
    </form>
  );
}
