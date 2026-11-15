'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@menu-labs/shared/ui/components/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@menu-labs/shared/ui/components/form';
import { Input } from '@menu-labs/shared/ui/components/input';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import { useApiClient } from '@/api/api-client-context';
import { signInFormSchema, type SignInFormValues } from './sign-in-form-schema';

const emptyValues: SignInFormValues = { email: '', password: '' };

/**
 * Always shown, even to someone already signed in (SPEC-0001, FR7). Opened by the SSO
 * endpoint with a restaurant's address, it sends that address with the email and
 * password; the API checks it and builds where to go (FR19).
 */
export function SignInForm({
  restaurantAddress,
}: {
  restaurantAddress?: string;
}) {
  const translate = useTranslations('login');
  const translateCommon = useTranslations('common');
  const getApiClient = useApiClient();

  const schema = useMemo(
    () => signInFormSchema((code) => translateCommon(`fieldErrors.${code}`)),
    [translateCommon],
  );
  const form = useForm<SignInFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  });

  const { submit, commonError, isSending } = useApiFormSubmit(form, (values) =>
    getApiClient().auth.signIn(
      restaurantAddress ? { ...values, restaurant: restaurantAddress } : values,
    ),
  );

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(submit)}
        className="flex flex-col gap-4"
      >
        <h1 className="text-2xl font-semibold">{translate('heading')}</h1>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('email')}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder={translate('emailPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('password')}</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder={translate('passwordPlaceholder')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {commonError && (
          <p role="alert" className="text-sm text-destructive">
            {commonError}
          </p>
        )}
        <Button type="submit" disabled={isSending}>
          {translate('submit')}
        </Button>
      </form>
    </Form>
  );
}
