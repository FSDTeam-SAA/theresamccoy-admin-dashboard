"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  BriefcaseBusiness,
  Award,
  ChartNoAxesColumn,
  MailCheck,
  Newspaper,
  Scale,
  Settings,
  BookOpen,
  ClipboardCheck,
  ListOrdered,
  CalendarClock,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Receipt,
  Users,
  FileSignature,
  Globe,
  LifeBuoy,
  Mail,
  Tags,
  Handshake,
  ClipboardPenLine,
  LayoutDashboard,
  UserRoundCheck,
  LogOut,
  UserRound,
  X,
} from "lucide-react";
import Image from "next/image";
import { signOut } from "next-auth/react";

const navigation = [
  {
    name: "Dashboard Overview",
    href: "/",
    group: "Overview",
    icon: LayoutDashboard,
  },
  {
    name: "User Management",
    href: "/users-management",
    group: "People",
    icon: UserRound,
  },
  {
    name: "Bookkeepers",
    href: "/bookkeepers",
    group: "People",
    icon: UserRoundCheck,
  },
  {
    name: "Business Owners",
    href: "/business-owners",
    group: "People",
    icon: BriefcaseBusiness,
  },
  {
    name: "Submissions",
    href: "/applications",
    group: "Vetting",
    icon: ClipboardPenLine,
  },
  {
    name: "Assessments",
    href: "/assessments",
    group: "Vetting",
    icon: ClipboardList,
  },
  {
    name: "Interview Requests",
    href: "/requests",
    group: "Marketplace",
    icon: Handshake,
  },
  {
    name: "Interviews",
    href: "/meetings",
    group: "Marketplace",
    icon: CalendarClock,
  },
  {
    name: "Contracts & Projects",
    href: "/engagements",
    group: "Marketplace",
    icon: FileSignature,
  },
  { name: "Courses", href: "/courses", group: "Training", icon: BookOpen },
  {
    name: "Tracks",
    href: "/tracks",
    group: "Training",
    icon: GraduationCap,
  },
  {
    name: "Enrollments",
    href: "/enrollments",
    group: "Training",
    icon: ListOrdered,
  },
  {
    name: "Assignment Reviews",
    href: "/course-assignments",
    group: "Training",
    icon: ClipboardCheck,
  },
  {
    name: "Certificates",
    href: "/certificates",
    group: "Training",
    icon: Award,
  },
  {
    name: "Mentoring",
    href: "/mentoring",
    group: "Training",
    icon: Users,
  },
  {
    name: "Support Inbox",
    href: "/support",
    group: "Support & Finance",
    icon: LifeBuoy,
  },
  {
    name: "Disputes",
    href: "/disputes",
    group: "Support & Finance",
    icon: Scale,
  },
  {
    name: "Payments",
    href: "/payments",
    group: "Support & Finance",
    icon: CreditCard,
  },
  {
    name: "Fee ledger",
    href: "/payments/fees",
    group: "Support & Finance",
    icon: Receipt,
  },
  { name: "Plans", href: "/plans", group: "Support & Finance", icon: Tags },
  {
    name: "Contact Inquiries",
    href: "/inquiries",
    group: "Support & Finance",
    icon: Mail,
  },
  { name: "Website Content", href: "/cms", group: "Site", icon: Globe },
  { name: "Blog & Resources", href: "/blog", group: "Site", icon: Newspaper },
  { name: "Newsletter", href: "/newsletter", group: "Site", icon: MailCheck },
  {
    name: "Analytics",
    href: "/analytics",
    group: "Insights",
    icon: ChartNoAxesColumn,
  },
  { name: "Settings", href: "/settings", group: "Insights", icon: Settings },
];

interface SidebarProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const matches = (pathname: string, href: string) =>
  pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

export function Sidebar({ open, setOpen }: SidebarProps) {
  const pathname = usePathname();
  // The most specific entry wins, so /payments/fees does not also light up Payments.
  const activeHref = navigation
    .filter((item) => matches(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      {/* Mobile Overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        className={cn(
          "fixed lg:sticky top-0 left-0 h-dvh shrink-0 overflow-hidden w-[280px] lg:w-[320px] bg-[#E8EEEE] text-[#003b3b] z-50 flex flex-col transition-transform duration-300",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        {/* Mobile Close Button */}
        <div className="absolute right-4 top-4 lg:hidden">
          <button
            className="cursor-pointer"
            aria-label="Close sidebar"
            onClick={() => setOpen(false)}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Logo */}
        <div className="shrink-0 flex items-center justify-center py-6">
          <Image
            src="/images/logo_image.png"
            alt="Bookkeepers Marketplace"
            width={150}
            height={120}
            className="h-auto max-h-[72px] w-auto max-w-[150px] object-contain"
            priority
          />
        </div>

        {/* Navigation */}
        <nav className="min-h-0 flex-1 space-y-2 flex flex-col items-center px-3 pb-2 overflow-x-hidden overflow-y-auto overscroll-contain mt-3 [scrollbar-width:thin] [scrollbar-color:#9BB7B2_transparent]">
          {navigation.map((item, index) => {
            const isActive = item.href === activeHref;

            const heading =
              item.group && item.group !== navigation[index - 1]?.group ? (
                <p
                  key={`group-${item.group}`}
                  className="w-full px-3 pt-3 text-[11px] font-semibold tracking-wide text-[#7A9A98] uppercase"
                >
                  {item.group}
                </p>
              ) : null;

            return (
              <Fragment key={item.name}>
                {heading}
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-[8px] border-l-4 border-transparent pl-3 pr-4 py-[8px] text-sm font-medium transition-all duration-200",
                    isActive
                      ? "rounded-[4px] border-l-[#3C6E6C] bg-[#003B3B] text-white"
                      : "text-[#245858] hover:bg-[#DCE6E6]",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-5 w-5 shrink-0",
                      isActive ? "text-white" : "text-[#245858]",
                    )}
                  />

                  <span
                    className={cn("text-base", isActive ? "font-semibold" : "")}
                  >
                    {item.name}
                  </span>
                </Link>
              </Fragment>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="shrink-0 p-6">
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/signin" })}
            className="group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#E6470B] cursor-pointer transition-all duration-300 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-5 w-5 transition-colors duration-300" />
            <span className="text-base">Log Out</span>
          </button>
        </div>
      </div>
    </>
  );
}
