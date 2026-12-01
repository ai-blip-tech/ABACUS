import type { Metadata } from "next";
import PasswordRecoveryForm from "../password-recovery-form";

export const metadata: Metadata = {
  title: "Восстановление пароля · Room Design",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return <PasswordRecoveryForm mode="request" />;
}
