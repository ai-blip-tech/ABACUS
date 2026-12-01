import type { Metadata } from "next";
import PasswordRecoveryForm from "../password-recovery-form";

export const metadata: Metadata = {
  title: "Новый пароль · Room Design",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return <PasswordRecoveryForm mode="reset" />;
}
