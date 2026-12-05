"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase-server";
import { dayNumber } from "@/lib/board";
import { seedIdentityOk } from "@/lib/seed-fields";

export async function editSeed(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const { supabase, user } = await requireUser();

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    notFound();
  }
  if (project.user_id !== user.id) {
    notFound();
  }

  const name = String(formData.get("name") ?? "").trim();
  const tagline = String(formData.get("tagline") ?? "").trim();
  const logoUrl = String(formData.get("logo_url") ?? "").trim();

  if (!seedIdentityOk(name, tagline, logoUrl)) {
    redirect(`/seeds/${projectId}/edit?error=invalid`);
  }

  const { error: updateError } = await supabase
    .from("projects")
    .update({ name, tagline: tagline || null, logo_url: logoUrl || null })
    .eq("id", projectId);
  if (updateError) {
    redirect(
      `/seeds/${projectId}/edit?error=update-failed&message=${encodeURIComponent(updateError.message)}`
    );
  }

  revalidatePath(`/seeds/${projectId}`);
  redirect(`/seeds/${projectId}`);
}

async function requireOwnOpenSeed(projectId: string) {
  const { supabase, user } = await requireUser();

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, user_id, planted_at, shipped_at")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    redirect(`/seeds/${projectId}?error=lookup`);
  }
  if (project.user_id !== user.id) {
    redirect(`/seeds/${projectId}?error=not-owner`);
  }
  if (project.shipped_at) {
    redirect(`/seeds/${projectId}?error=already-shipped`);
  }

  return { supabase, project };
}

export async function shipSeed(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const { supabase, project } = await requireOwnOpenSeed(projectId);

  // The receipt records the true day number, late or not. A live URL is
  // optional; the board's "built" pill links out when one was given.
  const shipUrl = String(formData.get("ship_url") ?? "").trim();
  if (shipUrl !== "" && !/^https?:\/\//.test(shipUrl)) {
    redirect(`/seeds/${projectId}?error=invalid-url`);
  }

  const shipDays = dayNumber(project.planted_at);

  const { error } = await supabase
    .from("projects")
    .update({
      shipped_at: new Date().toISOString(),
      ship_days: shipDays,
      ship_url: shipUrl || null,
    })
    .eq("id", projectId);
  if (error) {
    redirect(
      `/seeds/${projectId}?error=ship-failed&message=${encodeURIComponent(error.message)}`
    );
  }

  revalidatePath(`/seeds/${projectId}`);
  redirect(`/seeds/${projectId}`);
}

async function toggleWatch(formData: FormData, watch: boolean) {
  const projectId = String(formData.get("project_id") ?? "");
  const returnToRaw = String(formData.get("return_to") ?? "");
  // Same-origin relative paths only; anything else falls back to the
  // seed. Backslashes are rejected too — browsers treat "/\" like "//"
  // and resolve it to an off-site host.
  const returnTo =
    returnToRaw.startsWith("/") &&
    !returnToRaw.startsWith("//") &&
    !returnToRaw.includes("\\")
      ? returnToRaw
      : `/seeds/${projectId}`;
  const { supabase, user } = await requireUser();

  if (watch) {
    const { error } = await supabase
      .from("watchers")
      .upsert({ project_id: projectId, user_id: user.id })
      .eq("project_id", projectId)
      .eq("user_id", user.id);
    if (error) {
      redirect(
        `/seeds/${projectId}?error=watch-failed&message=${encodeURIComponent(error.message)}`
      );
    }
  } else {
    const { error } = await supabase
      .from("watchers")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", user.id);
    if (error) {
      redirect(
        `/seeds/${projectId}?error=watch-failed&message=${encodeURIComponent(error.message)}`
      );
    }
  }

  revalidatePath(`/seeds/${projectId}`);
  revalidatePath("/watching");
  revalidatePath(returnTo);
  redirect(returnTo);
}

// Upsert because (project_id, user_id) is the primary key: double-clicking
// the watch button must be idempotent, not an error.
export async function watchSeed(formData: FormData) {
  await toggleWatch(formData, true);
}

export async function unwatchSeed(formData: FormData) {
  await toggleWatch(formData, false);
}

// Founder updates are insert-only: the check is ownership in the action
// (clear errors) *and* the RLS policy (cannot be bypassed).
// Founder updates are insert-only for everyone else, but the owner can
// retract their own posts: ownership is checked in the action (clear
// errors) *and* in the RLS policy (cannot be bypassed).
export async function deleteUpdate(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const postId = String(formData.get("post_id") ?? "");
  const { supabase, user } = await requireUser();

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    redirect(`/seeds/${projectId}?error=lookup`);
  }
  if (project.user_id !== user.id) {
    redirect(`/seeds/${projectId}?error=not-owner`);
  }

  // select() asks PostgREST for the deleted row back: with RLS
  // blocking the delete (policy missing) the call "succeeds" with zero
  // rows gone, so a missing row is an explicit error, not a silent
  // no-op that reloads the page looking unchanged. image_path comes
  // back with the row so the storage object can be removed too.
  const { data: deleted, error: deleteError } = await supabase
    .from("seed_posts")
    .delete()
    .eq("id", postId)
    .eq("project_id", projectId)
    .select("id, image_path");
  if (deleteError) {
    redirect(
      `/seeds/${projectId}?error=delete-failed&message=${encodeURIComponent(deleteError.message)}`
    );
  }
  if (!deleted || deleted.length === 0) {
    redirect(`/seeds/${projectId}?error=delete-blocked`);
  }

  const imagePath = deleted[0].image_path;
  if (imagePath) {
    const { error: removeError } = await supabase.storage
      .from("avatars")
      .remove([imagePath]);
    if (removeError) {
      redirect(
        `/seeds/${projectId}?error=image-cleanup&message=${encodeURIComponent(
          removeError.message
        )}`
      );
    }
  }

  revalidatePath(`/seeds/${projectId}`);
  redirect(`/seeds/${projectId}`);
}

// Optional image on a founder update: same types and 2 MB bound as
// avatar photos, and the same server-action body limit already raised
// in next.config.ts. The object lands in the existing avatars bucket
// as a flat file in the uploader's own folder, so the 0010 owner-only
// storage policies apply unchanged.
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function postUpdate(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const { supabase, user } = await requireUser();

  if (body.length === 0 || body.length > 280) {
    redirect(`/seeds/${projectId}?error=invalid-update`);
  }

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();

  if (error || !project) {
    redirect(`/seeds/${projectId}?error=lookup`);
  }
  if (project.user_id !== user.id) {
    redirect(`/seeds/${projectId}?error=not-owner`);
  }

  // The image is optional: an absent or empty file posts a text-only
  // update exactly as before.
  const image = formData.get("image");
  let imagePath: string | null = null;
  if (image instanceof File && image.size > 0) {
    const ext = IMAGE_TYPES[image.type];
    if (!ext) {
      redirect(`/seeds/${projectId}?error=image-type`);
    }
    if (image.size > IMAGE_MAX_BYTES) {
      redirect(`/seeds/${projectId}?error=image-size`);
    }

    // Upload before the insert: a failed upload must not leave a
    // text row behind that was posted "with" an image it does not
    // have. The path is the verified user's folder plus a fresh uuid —
    // never a value from the form — so the 0010 insert policy applies.
    imagePath = `${user.id}/post-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(imagePath, image, { contentType: image.type });
    if (uploadError) {
      redirect(
        `/seeds/${projectId}?error=image-upload&message=${encodeURIComponent(
          uploadError.message
        )}`
      );
    }
  }

  const { error: insertError } = await supabase.from("seed_posts").insert({
    project_id: projectId,
    body,
    ...(imagePath ? { image_path: imagePath } : {}),
  });
  if (insertError) {
    // The upload already succeeded — remove the object so a rejected
    // post leaves nothing behind. If the removal fails too, the file
    // orphans until the account-deletion sweep collects the folder;
    // the row is gone either way, so nothing renders it.
    if (imagePath) {
      await supabase.storage.from("avatars").remove([imagePath]);
    }
    redirect(
      `/seeds/${projectId}?error=post-failed&message=${encodeURIComponent(
        insertError.message
      )}`
    );
  }

  revalidatePath(`/seeds/${projectId}`);
  redirect(`/seeds/${projectId}`);
}
