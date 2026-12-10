import './interactions.css';
import './page-transitions.css';
import './brand.css';

const siteUrl = process.env.SITE_URL?.trim();

export const metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-529VQ6PM" />
        <script>{`
          window.dataLayer = window.dataLayer || [];
          function gtag() { dataLayer.push(arguments); }
          gtag('js', new Date());
        `}</script>
      </head>
      <body className="pat-a-cat-site">{children}</body>
    </html>
  );
}
