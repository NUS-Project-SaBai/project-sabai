import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  return (
    <Html lang="en">
      <Head>
        <title>Sa&apos;Bai Biometrics</title>
        {/* Patient photos come from Cloudinary. */}
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link
          rel="preconnect"
          href="https://res.cloudinary.com"
          crossOrigin="anonymous"
        />
        {/* Supabase auth refresh and the Realtime websocket. */}
        {supabaseUrl && <link rel="preconnect" href={supabaseUrl} />}
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
