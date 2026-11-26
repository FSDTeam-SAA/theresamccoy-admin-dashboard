import { apiRequest } from "@/lib/api";

export type UserRole = "bookkeeper" | "business" | "admin";
export type UserStatus = "active" | "suspended";

/** User document as returned by GET /user (secret fields are stripped by the API). */
export interface ManagedUser {
  _id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phoneNumber?: string;
  address?: string;
  profilePicture?: string;
  createdAt?: string;
}

export const roleLabels: Record<UserRole, string> = {
  bookkeeper: "Bookkeeper",
  business: "Business Owner",
  admin: "Admin",
};

export const statusStyles: Record<UserStatus, string> = {
  active: "border-[#A0CE97] bg-[#EFFFEB] text-[#328335]",
  suspended: "border-[#FF9F94] bg-[#FFE0DA] text-[#F04438]",
};

export function displayName(user: ManagedUser) {
  return (
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.email
  );
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

export function listUsers(params: {
  page: number;
  limit: number;
  role?: UserRole;
  searchTerm?: string;
}) {
  return apiRequest<ManagedUser[]>("/user", { query: params });
}

export function deleteUser(id: string) {
  return apiRequest<unknown>(`/user/${id}`, { method: "DELETE" });
}

export function setUserStatus(id: string, status: UserStatus) {
  return apiRequest<ManagedUser>(`/user/${id}`, {
    method: "PUT",
    body: { status },
  });
}
