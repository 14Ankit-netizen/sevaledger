import React, { useEffect, useState } from "react";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Camera, Loader2, X } from "lucide-react";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { useAuth } from "@/lib/AuthContext";

// Only the member's own display name and photo are editable. The account's email
// address and role are managed by Base44 and can't be changed from here.
export default function EditProfileDialog({ open, onOpenChange, user }) {
  const { checkUserAuth } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDisplayName(user?.display_name || user?.full_name || "");
    setFile(null);
    setPreview(null);
    setRemovePhoto(false);
    setError("");
    setSaving(false);
  }, [open, user]);

  const pickFile = (event) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("Choose an image file for your photo.");
      return;
    }
    setError("");
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
    setRemovePhoto(false);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) {
      setError("Please enter your name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updates = { display_name: name };
      if (file) {
        const upload = await apiClient.integrations.Core.UploadPrivateFile({ file });
        updates.avatar_uri = upload.file_uri;
      } else if (removePhoto) {
        updates.avatar_uri = "";
      }
      await apiClient.auth.updateMe(updates);
      await checkUserAuth();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Update the name and photo shown on your account.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex items-center gap-4">
            {preview ? (
              <img
                src={preview}
                alt="New profile photo preview"
                className="h-16 w-16 shrink-0 rounded-full object-cover"
              />
            ) : (
              <ProfileAvatar
                name={displayName || user?.full_name || user?.email}
                avatarUri={removePhoto ? null : user?.avatar_uri}
                className="h-16 w-16 text-lg"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" asChild>
                <label htmlFor="profile-photo" className="cursor-pointer">
                  <Camera className="mr-1.5 h-4 w-4" />
                  {preview || user?.avatar_uri ? "Change photo" : "Add photo"}
                </label>
              </Button>
              {(preview || user?.avatar_uri) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                    setRemovePhoto(true);
                  }}
                >
                  <X className="mr-1.5 h-4 w-4" />
                  Remove
                </Button>
              )}
              <input
                id="profile-photo"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={pickFile}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="display-name">Display name</Label>
            <Input
              id="display-name"
              value={displayName}
              maxLength={60}
              autoComplete="name"
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Your name"
            />
            <p className="text-xs text-muted-foreground">
              Shown to you across SevaLedger. Your account's full name and email stay as they were.
            </p>
          </div>

          {error && (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}