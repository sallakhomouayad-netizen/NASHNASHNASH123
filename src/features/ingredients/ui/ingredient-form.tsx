"use client";

import { useId, useMemo, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  Field,
  FormCard,
  FormErrorSummary,
  GuardedBackButton,
  StickyActionBar,
} from "@/components/ui/form-primitives";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import type { IngredientApi } from "../api/ingredient-api";
import type { IngredientRecord } from "../model/ingredient";
import { mapIngredientSaveError, type IngredientFormErrors } from "../model/ingredient-errors";
import {
  mapIngredientCreateRequest,
  mapIngredientUpdateRequest,
} from "../mappers/ingredient-request-mapper";

const INGREDIENTS_PATH = "/admin/ingredients";
const NAME_MAX_LENGTH = 150;

interface IngredientFormProps {
  readonly mode: "create" | "edit";
  readonly api: IngredientApi;
  readonly initial?: IngredientRecord;
}

export function IngredientForm({ mode, api, initial }: IngredientFormProps) {
  const { notify } = useToast();
  const formId = `${useId()}-ingredient-form`;
  const [name, setName] = useState(initial?.name ?? "");
  const [savePending, setSavePending] = useState(false);
  const [formErrors, setFormErrors] = useState<IngredientFormErrors>({ fields: {} });
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);

  const dirty = useMemo(
    () => name !== (initial?.name ?? ""),
    [initial?.name, name],
  );
  const guard = useUnsavedChanges(dirty);

  const hasAnyError = Boolean(formErrors.form || formErrors.fields.name);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savePending) {
      return;
    }

    const normalizedName = name.trim();
    const localError = validateIngredientName(normalizedName);
    if (localError) {
      setFormErrors({ fields: { name: localError } });
      focusErrorSummary();
      return;
    }

    setSavePending(true);
    setFormErrors({ fields: {} });

    try {
      if (mode === "create") {
        await api.createIngredient(mapIngredientCreateRequest({ name: normalizedName }));
      } else if (initial) {
        await api.updateIngredient(
          initial.id,
          mapIngredientUpdateRequest({ name: normalizedName }, initial.backendSnapshot),
        );
      }

      notify({
        tone: "success",
        title: mode === "create" ? "Ingredient created" : "Changes saved",
        message:
          mode === "create"
            ? `"${normalizedName}" can now be assigned to products.`
            : `"${normalizedName}" has been updated.`,
      });

      guard.navigateAfterSave(INGREDIENTS_PATH);
    } catch (error) {
      // Entered data is deliberately preserved so a recoverable backend error
      // does not cost the user their input.
      setFormErrors(mapIngredientSaveError(error));
      focusErrorSummary();
    } finally {
      setSavePending(false);
    }
  }

  function focusErrorSummary() {
    window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
  }

  const submitLabel = savePending
    ? "Saving…"
    : mode === "create"
      ? "Add Ingredient"
      : "Save Changes";

  return (
    <div className="nash-form-page">
      <GuardedBackButton
        label="Back to Ingredients"
        onClick={() => guard.requestNavigation(INGREDIENTS_PATH)}
      />

      <header className="nash-form-page__header">
        <div className="nash-form-page__copy">
          <p className="nash-page-eyebrow">Catalogue / Ingredients</p>
          <h1>{mode === "create" ? "Add New Ingredient" : "Edit Ingredient"}</h1>
          <p className="nash-form-page__lede">
            {mode === "create"
              ? "Create an ingredient so it can be assigned to NASH products."
              : `Rename ${initial?.name ?? "this ingredient"} across every product that uses it.`}
          </p>
        </div>
        <Button type="submit" form={formId} disabled={savePending} aria-busy={savePending}>
          {submitLabel}
        </Button>
      </header>

      {hasAnyError ? (
        <FormErrorSummary
          ref={errorSummaryRef}
          heading="Please review the ingredient form."
          message={
            formErrors.form ?? "Correct the highlighted field and try again."
          }
        />
      ) : null}

      <form
        id={formId}
        className="nash-single-column-form"
        noValidate
        onSubmit={handleSubmit}
        aria-busy={savePending}
      >
        <FormCard
          headingId="ingredient-basic-info-heading"
          title="Basic Information"
          description="Ingredients are referenced by products. Names must be unique."
        >
          <Field
            id="ingredient-name"
            label="Ingredient Name"
            required
            {...(formErrors.fields.name ? { error: formErrors.fields.name } : {})}
          >
            {(fieldProps) => (
              <input
                {...fieldProps}
                name="name"
                type="text"
                value={name}
                maxLength={NAME_MAX_LENGTH}
                required
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
        </FormCard>

        <StickyActionBar
          status={
            savePending
              ? "Saving ingredient…"
              : dirty
                ? "Unsaved changes"
                : mode === "create"
                  ? "Ready to save"
                  : "No changes"
          }
          tone={dirty && !savePending ? "dirty" : "neutral"}
        >
          <Button
            type="button"
            variant="secondary"
            disabled={savePending}
            onClick={() => guard.requestNavigation(INGREDIENTS_PATH)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={savePending} aria-busy={savePending}>
            {submitLabel}
          </Button>
        </StickyActionBar>
      </form>

      <ConfirmDialog
        open={guard.dialogOpen}
        title="Discard unsaved changes?"
        description="You have changes that have not been saved. If you leave now, they will be lost."
        cancelLabel="Stay on page"
        confirmLabel="Discard changes"
        confirmVariant="danger"
        onOpenChange={(open) => {
          if (!open) {
            guard.stay();
          }
        }}
        onConfirm={guard.discard}
      />
    </div>
  );
}

function validateIngredientName(name: string): string | undefined {
  if (name.length === 0) {
    return "Ingredient Name is required.";
  }
  if (name.length > NAME_MAX_LENGTH) {
    return `Ingredient Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  }
  return undefined;
}
