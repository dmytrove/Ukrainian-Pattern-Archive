import {notFound} from 'next/navigation';
import {getRequestConfig} from 'next-intl/server';

// Can be imported from a shared config
const locales = ['uk', 'en'];

export default getRequestConfig(async ({locale}) => {
  console.log('getRequestConfig called with locale:', locale);
  
  // Handle undefined locale by using default
  const validLocale = locale || 'uk';
  
  // Validate that the incoming `locale` parameter is valid
  if (!locales.includes(validLocale as any)) {
    console.log('Invalid locale, calling notFound()');
    notFound();
  }

  console.log('Loading messages for locale:', validLocale);
  return {
    locale: validLocale,
    messages: (await import(`../messages/${validLocale}.json`)).default
  };
});