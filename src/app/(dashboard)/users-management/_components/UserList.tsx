"use client";

import { useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Ban,
  CircleCheck,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import Pagenation from "@/components/pagenation/Pagenation";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import UserFormDialog from "./UserFormDialog";
import ViewUserDetails from "./ViewUserDetails";
import {
  deleteUser,
  displayName,
  formatDate,
  initials,
  listUsers,
  roleLabels,
  setUserStatus,
  statusStyles,
  type ManagedUser,
  type UserRole,
} from "./users";

const filters: { label: string; role?: UserRole }[] = [
  { label: "All" },
  { label: "Bookkeepers", role: "bookkeeper" },
  { label: "Business Owners", role: "business" },
  { label: "Admins", role: "admin" },
];
const pageSize = 9;
const iconButton =
  "size-9 cursor-pointer rounded-md border transition-colors focus-visible:ring-[#7FA6A3]/40";

export default function UserList() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState(filters[0]);
  const [search, setSearch] = useState("");
  const searchTerm = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [viewUser, setViewUser] = useState<ManagedUser | null>(null);
  const [formUser, setFormUser] = useState<ManagedUser | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ManagedUser | null>(null);

  const query = useQuery({
    queryKey: ["users", filter.role, searchTerm, page],
    queryFn: () =>
      listUsers({
        page,
        limit: pageSize,
        role: filter.role,
        searchTerm: searchTerm || undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const users = query.data?.data ?? [];
  const total = query.data?.meta?.total ?? users.length;

  const statusMutation = useMutation({
    mutationFn: (user: ManagedUser) =>
      setUserStatus(
        user._id,
        user.status === "active" ? "suspended" : "active",
      ),
    onSuccess: (_, user) => {
      toast.success(
        `${displayName(user)} has been ${user.status === "active" ? "suspended" : "reactivated"}.`,
      );
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <section aria-label="User management" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter users by type"
          className="flex w-fit max-w-full overflow-x-auto border-b border-[#D6E0DD]"
        >
          {filters.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={filter.label === item.label}
              onClick={() => {
                setFilter(item);
                setPage(1);
              }}
              className={cn(
                "cursor-pointer whitespace-nowrap border-b-2 border-transparent px-4 py-3.5 text-xs text-[#7A8C94] transition-colors hover:text-[#003B3B]",
                filter.label === item.label &&
                  "border-[#245858] font-semibold text-[#003B3B]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <Button
          type="button"
          onClick={() => setFormUser("new")}
          className="h-11 cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D] sm:ml-auto"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add user
        </Button>
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#647478]"
          />
          <Input
            aria-label="Search users"
            placeholder="Search by name or email"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border-[#CDDCDA] bg-transparent pl-9 text-sm shadow-[0_2px_5px_#003b3b03] placeholder:text-[#647478] focus-visible:ring-[#7FA6A3]/30"
          />
        </div>
      </div>
      <div
        className="overflow-x-auto rounded-lg border border-[#E3EAE7] bg-white"
        aria-busy={query.isFetching}
      >
        <table className="w-full min-w-[800px] text-left text-[13px]">
          <thead className="bg-[#E8EEEE] text-xs text-[#354440]">
            <tr>
              {["Name", "User Type", "Email", "Joined", "Status", "Action"].map(
                (heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className={cn(
                      "px-4 py-3.5 font-medium",
                      ["Status", "Action"].includes(heading) && "text-center",
                    )}
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const name = displayName(user);
              return (
                <tr
                  key={user._id}
                  className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2 whitespace-nowrap text-[#153237]">
                      <Avatar className="size-9">
                        <AvatarImage
                          src={user.profilePicture}
                          alt=""
                          className="object-cover"
                        />
                        <AvatarFallback className="bg-[#E8EEEE] text-xs text-[#245858]">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      {name}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[#7A8C94]">
                    {roleLabels[user.role] ?? user.role}
                  </td>
                  <td className="px-4 py-3.5 text-[#7A8C94]">{user.email}</td>
                  <td className="px-4 py-3.5 text-[#7A8C94]">
                    <time dateTime={user.createdAt}>
                      {formatDate(user.createdAt)}
                    </time>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2 py-0.5 text-[10px] capitalize leading-4",
                        statusStyles[user.status] ?? statusStyles.active,
                      )}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className={cn(
                          iconButton,
                          "border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D] hover:border-[#7FA6A3] hover:bg-[#DDEAE6] hover:text-[#003B3B]",
                        )}
                        title="View user details"
                        aria-label={`View ${name}`}
                        onClick={() => setViewUser(user)}
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className={cn(
                          iconButton,
                          "border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D] hover:bg-[#DDEAE6]",
                        )}
                        title="Edit user"
                        aria-label={`Edit ${name}`}
                        onClick={() => setFormUser(user)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      {user.role !== "admin" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className={cn(
                              iconButton,
                              "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
                            )}
                            title={
                              user.status === "active"
                                ? "Suspend user"
                                : "Reactivate user"
                            }
                            aria-label={`${user.status === "active" ? "Suspend" : "Reactivate"} ${name}`}
                            disabled={statusMutation.isPending}
                            onClick={() => statusMutation.mutate(user)}
                          >
                            {user.status === "active" ? (
                              <Ban className="size-4" />
                            ) : (
                              <CircleCheck className="size-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className={cn(
                              iconButton,
                              "border-red-200 bg-red-50 text-red-600 hover:border-red-300 hover:bg-red-100 hover:text-red-700",
                            )}
                            title="Delete user"
                            aria-label={`Delete ${name}`}
                            onClick={() => setPendingDelete(user)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!users.length && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-14 text-center text-[#718589]"
                >
                  {query.isLoading
                    ? "Loading users…"
                    : query.isError
                      ? errorMessage(query.error, "Users could not be loaded.")
                      : "No users found. Try a different search or user type."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagenation
        currentPage={page}
        totalItems={total}
        pageSize={pageSize}
        onPageChange={setPage}
      />
      <ViewUserDetails
        user={viewUser}
        onOpenChange={(open) => {
          if (!open) setViewUser(null);
        }}
      />
      {formUser && (
        <UserFormDialog
          key={formUser === "new" ? "new" : formUser._id}
          user={formUser}
          open
          onClose={() => setFormUser(null)}
        />
      )}
      <DeleteModal
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        description={`Are you sure you want to delete ${pendingDelete ? displayName(pendingDelete) : "this user"}? This action cannot be undone.`}
        onConfirm={async () => {
          if (!pendingDelete) return;
          await deleteUser(pendingDelete._id);
          toast.success(`${displayName(pendingDelete)} has been deleted.`);
          if (users.length === 1 && page > 1) setPage(page - 1);
          await queryClient.invalidateQueries({ queryKey: ["users"] });
        }}
      />
    </section>
  );
}
