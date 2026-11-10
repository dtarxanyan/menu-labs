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
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { signUp } from '@/api/auth-api';
import { applyApiError } from '@/forms/form-errors';
import { goToAddress } from '@/forms/go-to-address';
import { useSettings } from '@/settings/settings-context';
import { signUpFormSchema, type SignUpFormValues } from './sign-up-form-schema';

const emptyValues: SignUpFormValues = {
  restaurantName: '',
  email: '',
  password: '',
  passwordConfirmation: '',
};

export function SignUpForm() {
  const translate = useTranslations('signup');
  const translateCommon = useTranslations('common');
  const settings = useSettings();
  const [commonError, setCommonError] = useState<string>();
  // Stays true once the API answered with where to go, so the form is not sent again
  // while the browser leaves for the restaurant's admin.
  const [isLeaving, setIsLeaving] = useState(false);

  const schema = useMemo(
    () => signUpFormSchema((code) => translateCommon(`fieldErrors.${code}`)),
    [translateCommon],
  );
  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  });

  async function submit(values: SignUpFormValues) {
    setCommonError(undefined);
    const result = await signUp(settings, values);
    if (result.outcome === 'success') {
      setIsLeaving(true);
      goToAddress(result.data.redirectUrl);
      return;
    }
    setCommonError(
      applyApiError(form, result, (key) =>
        translateCommon.has(key) ? translateCommon(key) : undefined,
      ),
    );
  }

  const isSending = form.formState.isSubmitting || isLeaving;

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
          name="restaurantName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('restaurantName')}</FormLabel>
              <FormControl>
                <Input autoComplete="organization" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('email')}</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" {...field} />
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
                <Input type="password" autoComplete="new-password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="passwordConfirmation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('passwordConfirmation')}</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" {...field} />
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
