import Link from "next/link";
import { hoverLine, labelClass } from "@/components/archive/shell";

/** A missing entry or page inside the archive. Links home by root path, which is the archive on its own domain. */
export default function ArchiveNotFound() {
  return (
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1060px] p-[30px] outline-none">
      <p className={labelClass}>Not found</p>
      <h1 className="mt-[44px] text-[32px] leading-[1.05]">There is no entry here.</h1>
      <p className="mt-[18px] text-[18px] leading-[1.5] text-[#AAA]">
        <Link href="/archive" className={`${hoverLine} text-white`}>
          All writings
        </Link>
      </p>
    </main>
  );
}
