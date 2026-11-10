import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { restaurantParameter } from '@/sign-in/restaurant-parameter';
import { SignInForm } from '@/sign-in/sign-in-form';

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations('login');
  return { title: translate('pageTitle') };
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const restaurantAddress = (await searchParams)[restaurantParameter];
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-8">
      <SignInForm
        restaurantAddress={
          typeof restaurantAddress === 'string' ? restaurantAddress : undefined
        }
      />
    </main>
  );
}
