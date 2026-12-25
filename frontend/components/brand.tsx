import Image from "next/image";
import mark from "@/app/icon.svg";
export default function Brand() {
  return (
    <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
      <Image src={mark} width={39} height={39} alt="" />
      Atlas<span className="font-normal text-emerald-300">Finance</span>
    </div>
  );
}
