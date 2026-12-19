import Image from "next/image";
import Link from "next/link";

export default function UCHLogo({
  href = "/",
  className = "h-10",
  priority = false,
}: {
  href?: string;
  className?: string;
  priority?: boolean;
}) {
  return <Link href={href} className="inline-flex shrink-0 items-center" aria-label="UCH Procurement home">
    <Image
      src="/uch-logo-transparent.png"
      alt="University College Hospital, Ibadan"
      width={200}
      height={200}
      className={`${className} w-auto object-contain`}
      priority={priority}
    />
  </Link>;
}
