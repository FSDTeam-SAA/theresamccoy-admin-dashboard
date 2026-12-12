"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiRequest, errorMessage } from "@/lib/api";
import type { ManagedUser, UserRole } from "./users";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const select =
  "mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm";

/** Create a user (`POST /user`) or edit one's details (`PUT /user/:id`, multipart). */
export default function UserFormDialog({
  user,
  open,
  onClose,
}: {
  user: ManagedUser | "new" | null;
  open: boolean;
  onClose: () => void;
}) {
  const editing = user && user !== "new" ? user : undefined;
  const queryClient = useQueryClient();
  const [first, setFirst] = useState(editing?.firstName ?? "");
  const [last, setLast] = useState(editing?.lastName ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [phone, setPhone] = useState(editing?.phoneNumber ?? "");
  const [address, setAddress] = useState(editing?.address ?? "");
  const [role, setRole] = useState<UserRole>("bookkeeper");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const minPassword = role === "admin" ? 12 : 8;

  const save = useMutation({
    mutationFn: (form: FormData) =>
      apiRequest(editing ? `/user/${editing._id}` : "/user", {
        method: editing ? "PUT" : "POST",
        body: form,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });

  const problem = () => {
    if (!first.trim() || !last.trim())
      return "First and last name are required.";
    if (!editing) {
      if (!EMAIL.test(email.trim())) return "Enter a valid email address.";
      if (password.length < minPassword)
        return `Use at least ${minPassword} characters for the password${role === "admin" ? " (admins need a longer one)" : ""}.`;
    }
    return null;
  };

  const submit = async () => {
    const p = problem();
    setError(p);
    if (p) return;
    const form = new FormData();
    form.append("firstName", first.trim());
    form.append("lastName", last.trim());
    if (phone.trim()) form.append("phoneNumber", phone.trim());
    if (address.trim()) form.append("address", address.trim());
    if (!editing) {
      form.append("email", email.trim().toLowerCase());
      form.append("password", password);
      form.append("role", role);
    }
    try {
      await save.mutateAsync(form);
      toast.success(editing ? "User updated" : "User created");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the user."));
    }
  };

  const field = "mt-1 h-10 border-[#CDDCDA]";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit user" : "Add user"}</DialogTitle>
          <DialogDescription>
            {editing
              ? editing.email
              : "The person can sign in right away with this email and password."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs">
              First name
              <Input
                value={first}
                onChange={(e) => setFirst(e.target.value)}
                className={field}
              />
            </label>
            <label className="text-xs">
              Last name
              <Input
                value={last}
                onChange={(e) => setLast(e.target.value)}
                className={field}
              />
            </label>
          </div>
          {!editing && (
            <>
              <label className="block text-xs">
                Email
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={field}
                />
              </label>
              <label className="block text-xs">
                Role
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className={select}
                >
                  <option value="bookkeeper">Bookkeeper</option>
                  <option value="business">Business Owner</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <label className="block text-xs">
                Temporary password
                <Input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={field}
                />
              </label>
            </>
          )}
          <label className="block text-xs">
            Phone (optional)
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={field}
            />
          </label>
          <label className="block text-xs">
            Address (optional)
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={field}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={save.isPending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {save.isPending
              ? "Saving…"
              : editing
                ? "Save changes"
                : "Create user"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
