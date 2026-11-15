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
  const getApiClient = useApiClient();

  const schema = useMemo(
    () => signUpFormSchema((code) => translateCommon(`fieldErrors.${code}`)),
    [translateCommon],
  );
  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  });

  const { submit, commonError, isSending } = useApiFormSubmit(form, (values) =>
    getApiClient().auth.signUp(values),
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
          name="restaurantName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{translate('restaurantName')}</FormLabel>
              <FormControl>
                <Input
                  autoComplete="organization"
                  placeholder={translate('restaurantNamePlaceholder')}
                  {...field}
                />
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
                  autoComplete="new-password"
                  placeholder={translate('passwordPlaceholder')}
                  {...field}
                />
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
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder={translate('passwordConfirmationPlaceholder')}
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
