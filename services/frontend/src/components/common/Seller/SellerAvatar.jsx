import { useState } from "react";

export default function SellerAvatar({ user, source = user?.avatar, className = "" }) {
  const [failed, setFailed] = useState(null);
  const initials = user?.name?.trim().split(/\s+/).filter(Boolean).slice(-2)
    .map(word => word.charAt(0)).join("").toLocaleUpperCase("vi") || "NB";

  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-seller-primary font-seller-headline font-semibold text-white ${className}`}>
      {source && source !== failed
        ? <img src={source} alt="" className="size-full object-cover" onError={() => setFailed(source)} />
        : initials}
    </span>
  );
}
