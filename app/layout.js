import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/400-italic.css';
import './globals.css';
import SplashScreen from '@/components/SplashScreen';

const title = 'ResideX — Luxury Villa & Apartment Rentals Pakistan';
const description = 'Find and book luxury villas, chalets, and penthouses across Pakistan with ResideX.';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: title, template: '%s — ResideX' },
  description,
  openGraph: { title, description, siteName: 'ResideX', type: 'website' },
};

export const viewport = { themeColor: '#080810' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ background: '#080810', minHeight: '100vh' }}>
        <SplashScreen />
        {children}
      </body>
    </html>
  );
}
