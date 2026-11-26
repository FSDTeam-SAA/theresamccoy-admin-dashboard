import React, { Suspense } from "react";
import LoginForm from "./_components/SignInForm";

export default function SignInPage() {
  // LoginForm reads ?callbackUrl, which requires a Suspense boundary.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
