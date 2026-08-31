"use client";

import { useEffect, useId, useMemo, useRef, useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/errors/api-error";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  Field,
  FormCard,
  FormErrorSummary,
  GuardedBackButton,
  StickyActionBar,
} from "@/components/ui/form-primitives";
import { mapCategoryCreateRequest, mapCategoryUpdateRequest } from "../mappers/category-request-mapper";
import type { CategoryApi } from "../api/category-api";
import type { CategoryRecord } from "../model/category";
import { mapCategorySaveError, type CategoryFormErrors } from "../model/category-errors";
import { CATEGORY_IMAGE_ACCEPT, validateCategoryImageCandidate } from "../model/category-image";
import { CategoryImage } from "./category-image";

interface CategoryFormProps {
  readonly mode: "create" | "edit";
  readonly api: CategoryApi;
  readonly initial?: CategoryRecord;
}

interface LocalErrors {
  name?: string;
  sortAt?: string;
}

export function CategoryForm({ mode, api, initial }: CategoryFormProps) {
  const router = useRouter();
  const { notify } = useToast();
  const formIdBase = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sortAt, setSortAt] = useState(initial ? String(initial.sortAt) : "");
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [uploadPending, setUploadPending] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [formErrors, setFormErrors] = useState<CategoryFormErrors>({ fields: {} });
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const uploadControllerRef = useRef<AbortController | null>(null);

  const dirty = useMemo(() => {
    if (mode === "create") {
      return (
        name.length > 0 ||
        description.length > 0 ||
        sortAt.length > 0 ||
        uploadedImageUrl !== null
      );
    }

    return (
      name !== (initial?.name ?? "") ||
      description !== (initial?.description ?? "") ||
      sortAt !== String(initial?.sortAt ?? "") ||
      uploadedImageUrl !== null ||
      removeImage
    );
  }, [description, initial, mode, name, removeImage, sortAt, uploadedImageUrl]);

  useEffect(() => {
    if (!dirty) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    return () => uploadControllerRef.current?.abort();
  }, []);

  const previewImage = uploadedImageUrl ?? (removeImage ? null : initial?.image ?? null);
  const displayName = name.trim() || initial?.name || "Category";
  const imageChanged = uploadedImageUrl !== null || removeImage;
  const hasAnyError = Boolean(
    formErrors.form ||
      formErrors.fields.name ||
      formErrors.fields.description ||
      formErrors.fields.sortAt ||
      formErrors.fields.image ||
      uploadError,
  );

  async function handleImageSelection(file: File | undefined) {
    if (!file || uploadPending) {
      return;
    }

    const validationError = validateCategoryImageCandidate(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    uploadControllerRef.current?.abort();
    const controller = new AbortController();
    uploadControllerRef.current = controller;
    setUploadError(null);
    setUploadPending(true);

    try {
      const uploaded = await api.uploadCategoryImage(file, controller.signal);
      setUploadedImageUrl(uploaded.url);
      setRemoveImage(false);
    } catch (error) {
      if (!controller.signal.aborted) {
        setUploadError(mapUploadError(error));
      }
    } finally {
      if (uploadControllerRef.current === controller) {
        uploadControllerRef.current = null;
        setUploadPending(false);
      }
    }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savePending || uploadPending) {
      return;
    }

    const localErrors = validateCategoryForm(name, sortAt);
    if (localErrors.name || localErrors.sortAt) {
      setFormErrors({ fields: localErrors });
      focusErrorSummary();
      return;
    }

    const normalizedName = name.trim();
    const parsedSortAt = Number(sortAt);
    const normalizedDescription = description.trim();
    setSavePending(true);
    setFormErrors({ fields: {} });

    try {
      if (mode === "create") {
        const request = mapCategoryCreateRequest({
          name: normalizedName,
          ...(normalizedDescription ? { description: normalizedDescription } : {}),
          sortAt: parsedSortAt,
          ...(uploadedImageUrl ? { image: uploadedImageUrl } : {}),
        });
        await api.createCategory(request);
      } else if (initial) {
        const initialDescription = initial.description ?? "";
        const descriptionChanged = description !== initialDescription;
        const imageIntent = uploadedImageUrl ?? (removeImage ? null : undefined);
        const request = mapCategoryUpdateRequest(
          {
            name: normalizedName,
            ...(descriptionChanged ? { description: normalizedDescription } : {}),
            sortAt: parsedSortAt,
            ...(imageIntent === undefined ? {} : { image: imageIntent }),
          },
          initial.backendSnapshot,
        );
        await api.updateCategory(initial.id, request);
      }

      // Only after the backend accepted the write.
      notify({
        tone: "success",
        title: mode === "create" ? "Category created" : "Changes saved",
        message:
          mode === "create"
            ? `"${normalizedName}" is now part of the NASH menu.`
            : `"${normalizedName}" has been updated.`,
      });

      router.push("/admin/categories");
      router.refresh();
    } catch (error) {
      setFormErrors(mapCategorySaveError(error));
      focusErrorSummary();
    } finally {
      setSavePending(false);
    }
  }

  function focusErrorSummary() {
    window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
  }

  function requestLeave() {
    if (dirty) {
      setLeaveDialogOpen(true);
    } else {
      router.push("/admin/categories");
    }
  }

  function discardAndLeave() {
    setLeaveDialogOpen(false);
    router.push("/admin/categories");
  }

  const formId = `${formIdBase}-category-form`;
  const submitLabel = savePending
    ? "Saving…"
    : mode === "create"
      ? "Add Category"
      : "Save Changes";

  return (
    <div className="nash-form-page">
      <GuardedBackButton label="Back to Categories" onClick={requestLeave} />

      <header className="nash-form-page__header">
        <div className="nash-form-page__copy">
          <p className="nash-page-eyebrow">Catalogue / Categories</p>
          <h1>{mode === "create" ? "Add New Category" : "Edit Category"}</h1>
          <p className="nash-form-page__lede">
            {mode === "create"
              ? "Name the category, give it a menu position, and choose its image."
              : `Update ${displayName} and how it appears on the NASH menu.`}
          </p>
        </div>
        <Button
          type="submit"
          form={formId}
          disabled={savePending || uploadPending}
          aria-busy={savePending}
        >
          {submitLabel}
        </Button>
      </header>

      {hasAnyError ? (
        <FormErrorSummary
          ref={errorSummaryRef}
          heading="Please review the category form."
          message={
            formErrors.form ?? uploadError ?? "Correct the highlighted fields and try again."
          }
        />
      ) : null}

      <form
        id={formId}
        className="nash-entity-form"
        noValidate
        onSubmit={handleSubmit}
        aria-busy={savePending || uploadPending}
      >
        <FormCard
          headingId="category-basic-info-heading"
          title="Basic Information"
          className="nash-entity-form__main"
        >
          <Field
            id="category-name"
            label="Category Name"
            required
            {...(formErrors.fields.name ? { error: formErrors.fields.name } : {})}
          >
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="name"
                type="text"
                value={name}
                maxLength={150}
                required
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>

          <Field
            id="category-description"
            label="Description"
            {...(formErrors.fields.description
              ? { error: formErrors.fields.description }
              : {})}
          >
            {(fieldProps) => (
              <textarea
                {...fieldProps}
                name="description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}
          </Field>

          <Field
            id="category-order"
            label="Menu position"
            required
            compact
            help="Lower numbers appear first. You can also drag categories into order from the category list."
            {...(formErrors.fields.sortAt ? { error: formErrors.fields.sortAt } : {})}
          >
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="sortAt"
                type="number"
                step="any"
                value={sortAt}
                required
                onChange={(event) => setSortAt(event.target.value)}
              />
            )}
          </Field>
        </FormCard>

        <FormCard
          headingId="category-image-heading"
          title="Category Image"
          className="nash-entity-form__aside"
          aside
        >
          <CategoryImage src={previewImage} name={displayName} variant="preview" />

          <div className="nash-image-actions">
            <label
              className="nash-button nash-button--secondary nash-button--sm nash-file-button"
              data-disabled={uploadPending || savePending ? "true" : undefined}
            >
              <span>
                {uploadPending ? "Uploading…" : previewImage ? "Replace" : "Choose Image"}
              </span>
              <input
                type="file"
                accept={CATEGORY_IMAGE_ACCEPT}
                disabled={uploadPending || savePending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void handleImageSelection(file);
                }}
              />
            </label>

            {/* Category images really are removable: `UpdateCategoryDto.image`
                is nullable and documents `null` as removal. */}
            {mode === "edit" && initial?.image && !removeImage && uploadedImageUrl === null ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={uploadPending || savePending}
                onClick={() => setRemoveImage(true)}
              >
                Remove
              </Button>
            ) : null}

            {mode === "edit" && imageChanged ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadPending || savePending}
                onClick={() => {
                  setUploadedImageUrl(null);
                  setRemoveImage(false);
                  setUploadError(null);
                }}
              >
                Restore Original
              </Button>
            ) : null}

            {mode === "create" && uploadedImageUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploadPending || savePending}
                onClick={() => {
                  setUploadedImageUrl(null);
                  setUploadError(null);
                }}
              >
                Clear Image
              </Button>
            ) : null}
          </div>
          <p className="nash-field-help">JPEG, PNG, WEBP, or SVG, smaller than 15 MB.</p>
          {uploadedImageUrl ? (
            <p className="nash-field-help" role="status">
              Image uploaded. Save the category to apply it.
            </p>
          ) : null}
          {removeImage ? (
            <p className="nash-field-help" role="status">
              The image will be removed when you save.
            </p>
          ) : null}
          {uploadError ? (
            <p className="nash-field-error" role="alert">
              {uploadError}
            </p>
          ) : null}
          {formErrors.fields.image ? (
            <p className="nash-field-error" role="alert">
              {formErrors.fields.image}
            </p>
          ) : null}
        </FormCard>

        <StickyActionBar
          status={
            uploadPending
              ? "Uploading image…"
              : savePending
                ? "Saving category…"
                : dirty
                  ? "Unsaved changes"
                  : "Ready to save"
          }
          tone={dirty && !savePending && !uploadPending ? "dirty" : "neutral"}
        >
          <Button
            type="button"
            variant="secondary"
            disabled={savePending || uploadPending}
            onClick={requestLeave}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={savePending || uploadPending}
            aria-busy={savePending}
          >
            {submitLabel}
          </Button>
        </StickyActionBar>
      </form>

      <ConfirmDialog
        open={leaveDialogOpen}
        title="Discard unsaved changes?"
        description="You have changes that have not been saved. If you leave now, they will be lost."
        cancelLabel="Stay on page"
        confirmLabel="Discard changes"
        confirmVariant="danger"
        onOpenChange={setLeaveDialogOpen}
        onConfirm={discardAndLeave}
      />
    </div>
  );
}

function validateCategoryForm(name: string, sortAt: string): LocalErrors {
  const normalizedName = name.trim();
  const errors: LocalErrors = {};

  if (!normalizedName) {
    errors.name = "Category Name is required.";
  } else if (normalizedName.length > 150) {
    errors.name = "Category Name must be 150 characters or fewer.";
  }

  if (!sortAt.trim()) {
    errors.sortAt = "Order is required.";
  } else if (!Number.isFinite(Number(sortAt))) {
    errors.sortAt = "Enter a valid order value.";
  }

  return errors;
}

function mapUploadError(error: unknown): string {
  if (error instanceof Error && error.name === "AbortError") {
    return "The image upload was cancelled.";
  }
  if (error instanceof ApiRequestError && error.details.status === 413) {
    return "Choose an image smaller than 15 MB.";
  }
  return "The category image could not be uploaded. Please try again.";
}
