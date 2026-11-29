"use client";

import { AuthFormLayout } from "@/components/auth-form-layout";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import {
  useOAuthSignInMutation,
  useSignUpMutation,
} from "@/hooks/auth/use-auth-mutations";
import { getAuthErrorMessage } from "@/hooks/auth/auth-result";
import { reconcileAuthTransition } from "@/hooks/auth/reconcile-auth-transition";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  getPasswordMinimumError,
  PASSWORD_MIN_LENGTH,
} from "@/services/auth/password";
import type { OAuthProvider } from "@/services/auth/types";

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isHydrated = useHydrated();
  const signUpMutation = useSignUpMutation();
  const oauthSignIn = useOAuthSignInMutation();
  const isLoading = signUpMutation.isPending || oauthSignIn.isPending;
  const interactionsDisabled = !isHydrated || isLoading;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    setErrorMessage(null);

    const passwordError = getPasswordMinimumError(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    try {
      const result = await signUpMutation.mutateAsync({ email, password });

      if (!result.ok) {
        setErrorMessage(
          getAuthErrorMessage(result, "Unable to create your account."),
        );
        return;
      }

      reconcileAuthTransition(queryClient);
      router.push(result.redirectPath);
    } catch (error) {
      console.error("Sign up failed", error);
      setErrorMessage("Unable to create your account. Please try again.");
    }
  };

  const handleOAuthSignIn = (provider: OAuthProvider) => {
    oauthSignIn.mutate(
      { provider },
      {
        onSuccess: (result) => {
          if (result.ok && "redirectUrl" in result && result.redirectUrl) {
            window.location.href = result.redirectUrl;
            return;
          }

          if ("redirectPath" in result && result.redirectPath) {
            router.push(result.redirectPath);
          }
        },
        onError: (error) => {
          console.error("OAuth sign in failed", error);
        },
      },
    );
  };

  return (
    <AuthFormLayout
      title="Create your account."
      description="A new home for your next idea."
      className={className}
      {...props}
    >
      <form className="w-full" method="post" onSubmit={handleSubmit}>
        <FieldGroup className="gap-5">
          <Field>
            <Button
              variant="outline"
              type="button"
              className="h-11 w-full justify-center rounded-full"
              onClick={() => handleOAuthSignIn("google")}
              disabled={interactionsDisabled}
            >
              <Image
                src="/logos/google-logo.webp"
                alt=""
                width={16}
                height={16}
                className="size-4 object-contain"
              />
              Sign up with Google
            </Button>
          </Field>
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-background">
            Or use your email
          </FieldSeparator>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="h-11 rounded-lg"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              className="h-11 rounded-lg"
              minLength={PASSWORD_MIN_LENGTH}
              aria-describedby="password-help"
              required
            />
            <FieldDescription id="password-help">
              At least 8 characters.
            </FieldDescription>
          </Field>
          {errorMessage && (
            <p className="text-destructive text-sm" role="alert">
              {errorMessage}
            </p>
          )}
          <Field>
            <Button
              className="h-11 rounded-full"
              type="submit"
              disabled={interactionsDisabled}
            >
              {isLoading ? "Creating account..." : "Create Account"}
            </Button>
          </Field>
          <FieldDescription className="text-center">
            Already have an account? <Link href="/signin">Sign in</Link>
          </FieldDescription>
        </FieldGroup>
      </form>
    </AuthFormLayout>
  );
}
