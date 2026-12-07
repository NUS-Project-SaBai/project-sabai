import Image from "next/image";

export default function SabaiLogo() {
  return (
    <div className="size-8 shrink-0 p-0.5">
      <Image src="/sabaiLogo.png" alt="" width={28} height={28} priority />
    </div>
  );
}
