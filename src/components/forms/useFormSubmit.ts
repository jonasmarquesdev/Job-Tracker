"use client";

import { startTransition } from "react";

/**
 * React 19 reseta formulários não controlados após `<form action>`.
 * Para manter os valores digitados quando a validação falha, enviamos via
 * onSubmit + startTransition (preservando o botão "submitter", ex.: intent=job).
 */
export function submitWithoutReset(formAction: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => formAction(fd));
  };
}
