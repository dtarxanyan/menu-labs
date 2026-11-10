import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SignUpForm } from '@/sign-up/sign-up-form';

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations('signup');
  return { title: translate('pageTitle') };
}

export default function SignUpPage() {
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-8">
      <SignUpForm />
    </main>
  );
}
