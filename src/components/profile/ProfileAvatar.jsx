import React, { useState } from "react";
import { cn } from "@/lib/utils";
import useAvatarUrl from "@/hooks/use-avatar-url";

const initialsFor = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Profile photo with initials fallback. The photo is served from private storage
// through a short-lived signed URL.
export default function ProfileAvatar({ name, avatarUri, className, textClassName, alt }) {
  const url = useAvatarUrl(avatarUri);
  const [broken, setBroken] = useState(false);
  const showPhoto = Boolean(url) && !broken;

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-heading font-semibold text-primary",
        className
      )}
    >
      {showPhoto ? (
        <img
          src={url}
          alt={alt || (name ? `${name} profile photo` : "Profile photo")}
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className={cn("select-none leading-none", textClassName)}>{initialsFor(name)}</span>
      )}
    </span>
  );
}