"use client";

import { CalendarDays, MapPin, Mail, Phone } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  displayName,
  formatDate,
  initials,
  roleLabels,
  statusStyles,
  type ManagedUser,
} from "./users";

export default function ViewUserDetails({
  user,
  onOpenChange,
}: {
  user: ManagedUser | null;
  onOpenChange: (open: boolean) => void;
}) {
  const name = user ? displayName(user) : "";
  const information = user
    ? [
        { label: "Email", value: user.email, icon: Mail },
        { label: "Phone", value: user.phoneNumber || "—", icon: Phone },
        { label: "Address", value: user.address || "—", icon: MapPin },
        {
          label: "Joined",
          value: formatDate(user.createdAt),
          icon: CalendarDays,
        },
      ]
    : [];

  return (
    <Dialog open={!!user} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] gap-0 overflow-y-auto rounded-lg border-0 bg-[#F8F8F8] p-4 text-[#172B2B] sm:max-w-[575px]"
      >
        <DialogTitle className="sr-only">User details: {name}</DialogTitle>
        <DialogDescription className="sr-only">
          Account information for this user.
        </DialogDescription>
        {user && (
          <>
            <div className="flex items-center gap-3 border-b border-[#CCD2D1] pb-4">
              <Avatar className="size-[52px] shrink-0">
                <AvatarImage
                  src={user.profilePicture}
                  alt={name}
                  className="object-cover"
                />
                <AvatarFallback className="bg-[#DDE9E6] font-semibold text-[#003B3B]">
                  {initials(name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{name}</p>
                <p className="mt-1 text-[11px] text-[#8A999C]">
                  {roleLabels[user.role] ?? user.role}
                </p>
                <span
                  className={cn(
                    "mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] capitalize leading-4",
                    statusStyles[user.status] ?? statusStyles.active,
                  )}
                >
                  <span
                    className="size-1 rounded-full bg-current"
                    aria-hidden="true"
                  />
                  {user.status}
                </span>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {information.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg bg-white px-3.5 py-2.5 shadow-[2px_4px_7px_#0000000d]"
                >
                  <dt className="flex items-center gap-1 text-[11px] text-[#8A999C]">
                    <Icon className="size-3" aria-hidden="true" />
                    {label}
                  </dt>
                  <dd className="mt-0.5 break-words text-sm font-medium text-[#222727]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex justify-end">
              <DialogClose asChild>
                <Button className="h-11 min-w-[125px] cursor-pointer rounded-sm bg-[#003B3B] text-sm font-medium text-white hover:bg-[#00504D]">
                  Close
                </Button>
              </DialogClose>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
