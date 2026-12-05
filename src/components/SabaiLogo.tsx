import Image from "next/image";

export default function SabaiLogo() {
  return (
    <div className="h-9 w-9 p-1 rounded-md bg-secondary-800">
      <Image src="/sabaiLogo.png" alt="" width={32} height={32} priority />
    </div>
  );
}
