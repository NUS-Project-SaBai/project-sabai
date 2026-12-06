import type { GetServerSideProps } from "next";
import { paths } from "@/utils/paths";

function Home() {
  return null;
}

// Redirect on the server so the home URL never flashes an empty page before
// the client-side navigation happens.
export const getServerSideProps: GetServerSideProps = async () => ({
  redirect: {
    destination: paths.patient(),
    permanent: false,
  },
});

export default Home;
