import Head from "next/head";

/** Sets the document title so open tabs and bookmarks name the current page. */
export default function PageTitle({ title }: { title: string }) {
  return (
    <Head>
      <title>{`${title} | Sa'Bai Biometrics`}</title>
    </Head>
  );
}
