"use client";

import { useCallback, useId, useMemo, useRef, useState, type SubmitEvent } from "react";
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
import type { CategoryApi } from "@/features/categories/api/category-api";
import { loadCategoryOptions } from "@/features/categories/api/category-options";
import type { IngredientApi } from "@/features/ingredients/api/ingredient-api";
import { loadIngredientOptions } from "@/features/ingredients/api/ingredient-options";
import { useListRequest } from "@/hooks/use-list-request";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import type { ProductApi } from "../api/product-api";
import type { ProductRecord } from "../model/product";
import {
  diffIngredientAssignments,
  isEmptyAssignmentDiff,
  toUniqueIngredientIds,
} from "../model/ingredient-assignment";
import {
  mapProductLoadError,
  mapProductSaveError,
  type ProductFormErrors,
} from "../model/product-errors";
import {
  isAllowedPriceInput,
  normalizePriceForTransport,
  PRODUCT_PRICE_MAX_LENGTH,
  validatePriceInput,
} from "../model/product-price";
import {
  mapProductCreateRequest,
  mapProductCreateWithIngredientsRequest,
  mapProductUpdateRequest,
} from "../mappers/product-request-mapper";
import { IngredientSelector } from "./ingredient-selector";
import { ProductAvailabilityControl } from "./product-availability-control";
import { ProductImageField } from "./product-image-field";

const PRODUCTS_PATH = "/admin/products";
const NEW_INGREDIENT_PATH = "/admin/ingredients/new";
const NAME_MAX_LENGTH = 150;

export interface ProductFormInitialState {
  readonly product: ProductRecord;
  readonly assignedIngredientIds: readonly number[];
}

interface ProductFormProps {
  readonly mode: "create" | "edit";
  readonly productApi: ProductApi;
  readonly categoryApi: CategoryApi;
  readonly ingredientApi: IngredientApi;
  readonly initial?: ProductFormInitialState;
  /** Called after an edit save so the screen can adopt authoritative state. */
  readonly onReloaded?: () => void;
}

/**
 * One form system for both Product create and Product edit.
 *
 * Layout is a two-column workspace: identity and composition on the left, the
 * image and availability panels on the right, and a sticky status/action bar
 * across the bottom. DOM order is Basic Information → Product Image →
 * Ingredients → Availability, which is both the desktop grid order and the
 * correct single-column order on mobile, so no CSS reordering is needed.
 *
 * Deliberate departures from the visual reference, because the contract does not
 * support them:
 *
 * - **No description character counter.** Neither `CreateProductDto` nor
 *   `UpdateProductDto` declares a `maxLength` on `description`, so any "n/300"
 *   counter would be an invented limit.
 * - **No image Remove control.** `UpdateProductDto.image` is not nullable and
 *   `CreateProductDto` requires an image, so replace is the only real operation.
 * - **No availability control while creating.** `CreateProductDto` has no
 *   availability field; creation takes the backend default, and the panel is
 *   only shown on edit where a real endpoint backs it.
 * - **No currency suffix on price.** No currency is documented anywhere in the
 *   contract.
 */
export function ProductForm({
  mode,
  productApi,
  categoryApi,
  ingredientApi,
  initial,
  onReloaded,
}: ProductFormProps) {
  const initialProduct = initial?.product;
  const initialIngredientIds = useMemo(
    () => toUniqueIngredientIds(initial?.assignedIngredientIds ?? []),
    [initial?.assignedIngredientIds],
  );
  const { notify } = useToast();
  const formId = `${useId()}-product-form`;

  const [name, setName] = useState(initialProduct?.name ?? "");
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [categoryId, setCategoryId] = useState(
    initialProduct ? String(initialProduct.categoryId) : "",
  );
  const [price, setPrice] = useState(initialProduct?.price ?? "");
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [selectedIngredientIds, setSelectedIngredientIds] =
    useState<readonly number[]>(initialIngredientIds);

  const [availability, setAvailability] = useState(initialProduct?.isAvailable ?? true);
  const [availabilityPending, setAvailabilityPending] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  const [savePending, setSavePending] = useState(false);
  const [formErrors, setFormErrors] = useState<ProductFormErrors>({ fields: {} });
  const [partialOutcome, setPartialOutcome] = useState<string | null>(null);
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);

  const loadCategories = useCallback(
    (signal: AbortSignal) => loadCategoryOptions(categoryApi, signal),
    [categoryApi],
  );
  const categoryRequest = useListRequest(
    "product-form-categories",
    loadCategories,
    mapProductLoadError,
  );

  const loadIngredients = useCallback(
    (signal: AbortSignal) => loadIngredientOptions(ingredientApi, signal),
    [ingredientApi],
  );
  const ingredientRequest = useListRequest(
    "product-form-ingredients",
    loadIngredients,
    mapProductLoadError,
  );

  const dirty = useMemo(() => {
    if (mode === "create") {
      return (
        name.length > 0 ||
        description.length > 0 ||
        categoryId.length > 0 ||
        price.length > 0 ||
        uploadedImageUrl !== null ||
        selectedIngredientIds.length > 0
      );
    }

    return (
      name !== (initialProduct?.name ?? "") ||
      description !== (initialProduct?.description ?? "") ||
      categoryId !== String(initialProduct?.categoryId ?? "") ||
      price !== (initialProduct?.price ?? "") ||
      uploadedImageUrl !== null ||
      !sameIdSet(selectedIngredientIds, initialIngredientIds)
    );
  }, [
    categoryId,
    description,
    initialIngredientIds,
    initialProduct,
    mode,
    name,
    price,
    selectedIngredientIds,
    uploadedImageUrl,
  ]);

  const guard = useUnsavedChanges(dirty);

  const hasAnyError =
    Boolean(formErrors.form) || Object.keys(formErrors.fields).length > 0;
  const displayName = name.trim() || initialProduct?.name || "Product";
  const effectiveImageUrl = uploadedImageUrl ?? initialProduct?.image ?? null;
  const submitLabel = savePending
    ? "Saving…"
    : mode === "create"
      ? "Add Product"
      : "Save Changes";

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savePending) {
      return;
    }

    const validation = validateProductForm({
      mode,
      name,
      categoryId,
      price,
      hasImage: effectiveImageUrl !== null,
    });

    if (Object.keys(validation).length > 0) {
      setFormErrors({ fields: validation });
      setPartialOutcome(null);
      focusErrorSummary();
      return;
    }

    const normalizedName = name.trim();
    const normalizedDescription = description.trim();
    const transportPrice = normalizePriceForTransport(price);
    const parsedCategoryId = Number(categoryId);

    if (transportPrice === undefined) {
      setFormErrors({ fields: { price: "Enter a valid price." } });
      focusErrorSummary();
      return;
    }

    setSavePending(true);
    setFormErrors({ fields: {} });
    setPartialOutcome(null);

    try {
      if (mode === "create") {
        await createProduct({
          name: normalizedName,
          description: normalizedDescription,
          categoryId: parsedCategoryId,
          price: transportPrice,
          imageUrl: uploadedImageUrl as string,
        });
        notify({
          tone: "success",
          title: "Product created",
          message: `"${normalizedName}" is now in the catalogue.`,
        });
        guard.navigateAfterSave(PRODUCTS_PATH);
        return;
      }

      const outcome = await saveProductEdit({
        name: normalizedName,
        description: normalizedDescription,
        categoryId: parsedCategoryId,
        price: transportPrice,
      });

      if (outcome === null) {
        notify({
          tone: "success",
          title: "Changes saved",
          message: `"${normalizedName}" has been updated.`,
        });
        guard.navigateAfterSave(PRODUCTS_PATH);
        return;
      }

      // Product saved but ingredient assignments did not fully apply. There is
      // no global success here — a partial outcome is reported as a warning and
      // the detail stays in the form's own recovery panel.
      notify({
        tone: "warning",
        title: "Saved with exceptions",
        message: "Some ingredient changes were not applied. See the details on the form.",
      });
      setPartialOutcome(outcome);
      onReloaded?.();
      focusErrorSummary();
    } catch (error) {
      setFormErrors(mapProductSaveError(error));
      focusErrorSummary();
    } finally {
      setSavePending(false);
    }
  }

  async function createProduct(input: {
    readonly name: string;
    readonly description: string;
    readonly categoryId: number;
    readonly price: string;
    readonly imageUrl: string;
  }) {
    const base = {
      name: input.name,
      categoryId: input.categoryId,
      ...(input.description ? { description: input.description } : {}),
      price: input.price,
      image: input.imageUrl,
    };

    // `ingredientIds` must be non-empty on the aggregate endpoint, so the
    // endpoint is chosen from the selection rather than always using one.
    if (selectedIngredientIds.length > 0) {
      await productApi.createProductWithIngredients(
        mapProductCreateWithIngredientsRequest({
          ...base,
          ingredientIds: toUniqueIngredientIds(selectedIngredientIds),
        }),
      );
      return;
    }

    await productApi.createProduct(mapProductCreateRequest(base));
  }

  /** Returns `null` on a fully successful save, or a partial-outcome message. */
  async function saveProductEdit(input: {
    readonly name: string;
    readonly description: string;
    readonly categoryId: number;
    readonly price: string;
  }): Promise<string | null> {
    if (!initialProduct) {
      return null;
    }

    const descriptionChanged =
      input.description !== (initialProduct.description ?? "");

    await productApi.updateProduct(
      initialProduct.id,
      mapProductUpdateRequest(
        {
          name: input.name,
          categoryId: input.categoryId,
          ...(descriptionChanged ? { description: input.description } : {}),
          price: input.price,
          // Omitted preserves the current image; the contract has no removal.
          ...(uploadedImageUrl ? { image: uploadedImageUrl } : {}),
        },
        initialProduct.backendSnapshot,
      ),
    );

    const diff = diffIngredientAssignments(
      initialIngredientIds,
      toUniqueIngredientIds(selectedIngredientIds),
    );

    if (isEmptyAssignmentDiff(diff)) {
      return null;
    }

    const failures: string[] = [];
    // Failures name the ingredient, never its identifier.
    const nameFor = (ingredientId: number) =>
      ingredientOptions.find((option) => option.id === ingredientId)?.name ??
      "an ingredient";

    for (const ingredientId of diff.toAssign) {
      try {
        await productApi.assignProductIngredient(initialProduct.id, ingredientId);
      } catch {
        failures.push(`${nameFor(ingredientId)} could not be added`);
      }
    }

    for (const ingredientId of diff.toUnassign) {
      try {
        await productApi.unassignProductIngredient(initialProduct.id, ingredientId);
      } catch {
        failures.push(`${nameFor(ingredientId)} could not be removed`);
      }
    }

    if (failures.length === 0) {
      return null;
    }

    return `The product details were saved, but some ingredient changes were not applied: ${failures.join("; ")}. The ingredient list below has been reloaded from the server.`;
  }

  async function toggleAvailability(next: boolean) {
    if (!initialProduct || availabilityPending) {
      return;
    }

    setAvailabilityPending(true);
    setAvailabilityError(null);

    try {
      const updated = await productApi.setProductAvailability(initialProduct.id, next);
      setAvailability(updated.isAvailable);
      notify({
        tone: "success",
        title: updated.isAvailable ? "Product available" : "Product hidden",
        message: updated.isAvailable
          ? `"${displayName}" is showing on the menu.`
          : `"${displayName}" is no longer showing on the menu.`,
      });
    } catch {
      setAvailabilityError(
        "Availability could not be updated. The product still shows its last confirmed state.",
      );
    } finally {
      setAvailabilityPending(false);
    }
  }

  function focusErrorSummary() {
    window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
  }

  const categoryOptions = categoryRequest.data?.options ?? [];
  const ingredientOptions = ingredientRequest.data?.options ?? [];

  return (
    <div className="nash-form-page">
      <GuardedBackButton
        label="Back to Products"
        onClick={() => guard.requestNavigation(PRODUCTS_PATH)}
      />

      <header className="nash-form-page__header">
        <div className="nash-form-page__copy">
          <p className="nash-page-eyebrow">Catalogue / Products</p>
          <h1>{mode === "create" ? "Add New Product" : "Edit Product"}</h1>
          <p className="nash-form-page__lede">
            {mode === "create"
              ? "Create a product, set its price and image, and attach its ingredients."
              : `Update ${displayName} details and menu visibility.`}
          </p>
        </div>
        <Button
          type="submit"
          form={formId}
          disabled={savePending}
          aria-busy={savePending}
        >
          {submitLabel}
        </Button>
      </header>

      {hasAnyError ? (
        <FormErrorSummary
          ref={errorSummaryRef}
          heading="Please review the product form."
          message={formErrors.form ?? "Correct the highlighted fields and try again."}
        />
      ) : null}

      {partialOutcome ? (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          className="nash-form-error-summary nash-form-error-summary--warning"
          role="alert"
        >
          <strong>Saved with exceptions</strong>
          <p>{partialOutcome}</p>
        </div>
      ) : null}

      <form
        id={formId}
        className="nash-product-form"
        data-mode={mode}
        noValidate
        onSubmit={handleSubmit}
        aria-busy={savePending}
      >
        <FormCard
          headingId="product-basic-heading"
          title="Basic Information"
          className="nash-product-form__basic"
        >
          <Field
            id="product-name"
            label="Product Name"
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

          <Field
            id="product-description"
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

          <div className="nash-field-row">
            <Field
              id="product-category"
              label="Category"
              required
              {...(categoryRequest.error
                ? { help: "Categories could not be loaded. Retry to choose one." }
                : {})}
              {...(formErrors.fields.categoryId
                ? { error: formErrors.fields.categoryId }
                : {})}
            >
              {(fieldProps) => (
                <select
                  {...fieldProps}
                  name="categoryId"
                  value={categoryId}
                  required
                  disabled={savePending || categoryRequest.loading}
                  onChange={(event) => setCategoryId(event.target.value)}
                >
                  <option value="">
                    {categoryRequest.loading
                      ? "Loading categories…"
                      : "Select a category"}
                  </option>
                  {categoryOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>

            <Field
              id="product-price"
              label="Price"
              required
              help="Up to two decimal places."
              {...(formErrors.fields.price ? { error: formErrors.fields.price } : {})}
            >
              {(fieldProps) => (
                <input
                  {...fieldProps}
                  name="price"
                  // A text input with a numeric keypad hint: `type="number"`
                  // would let the browser reformat the value and break the
                  // decimal-string contract.
                  type="text"
                  inputMode="decimal"
                  value={price}
                  maxLength={PRODUCT_PRICE_MAX_LENGTH}
                  required
                  autoComplete="off"
                  onChange={(event) => {
                    const next = event.target.value;
                    if (isAllowedPriceInput(next)) {
                      setPrice(next);
                    }
                  }}
                />
              )}
            </Field>
          </div>

          {categoryRequest.error ? (
            <button
              type="button"
              className="nash-link-button"
              onClick={categoryRequest.reload}
            >
              Retry loading categories
            </button>
          ) : null}
        </FormCard>

        <FormCard
          headingId="product-image-heading"
          title="Product Image"
          className="nash-product-form__image"
          aside
        >
          <ProductImageField
            productName={displayName}
            currentImageUrl={initialProduct?.image ?? null}
            uploadedImageUrl={uploadedImageUrl}
            disabled={savePending}
            {...(formErrors.fields.image ? { error: formErrors.fields.image } : {})}
            upload={(file, signal) => productApi.uploadProductImage(file, signal)}
            onUploaded={setUploadedImageUrl}
            onRevert={() => setUploadedImageUrl(null)}
          />
        </FormCard>

        <FormCard
          headingId="product-ingredients-heading"
          title="Ingredients"
          className="nash-product-form__ingredients"
          description={
            mode === "create"
              ? "Selected ingredients are saved together with the product, in one step."
              : "Ingredient changes are applied after the product details are saved."
          }
        >
          <IngredientSelector
            available={ingredientOptions}
            selectedIds={selectedIngredientIds}
            disabled={savePending}
            loading={ingredientRequest.loading}
            {...(ingredientRequest.error ? { loadError: ingredientRequest.error } : {})}
            truncated={ingredientRequest.data?.truncated ?? false}
            {...(formErrors.fields.ingredientIds
              ? { error: formErrors.fields.ingredientIds }
              : {})}
            onToggle={(ingredientId, isSelected) =>
              setSelectedIngredientIds((current) =>
                isSelected
                  ? [...current, ingredientId]
                  : current.filter((id) => id !== ingredientId),
              )
            }
            onRetry={ingredientRequest.reload}
            onAddNew={() => guard.requestNavigation(NEW_INGREDIENT_PATH)}
          />
        </FormCard>

        {mode === "edit" && initialProduct ? (
          <FormCard
            headingId="product-availability-heading"
            title="Availability & Visibility"
            className="nash-product-form__availability"
            aside
            description="This is saved the moment you switch it, separately from the rest of the form."
          >
            <ProductAvailabilityControl
              productId={initialProduct.id}
              productName={displayName}
              isAvailable={availability}
              pending={availabilityPending}
              onChange={(next) => void toggleAvailability(next)}
            />
            {availabilityError ? (
              <p className="nash-field-error" role="alert">
                {availabilityError}
              </p>
            ) : null}
          </FormCard>
        ) : null}

        <StickyActionBar
          status={
            savePending
              ? "Saving product…"
              : partialOutcome
                ? "Saved with exceptions"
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
            onClick={() => guard.requestNavigation(PRODUCTS_PATH)}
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

function validateProductForm(input: {
  readonly mode: "create" | "edit";
  readonly name: string;
  readonly categoryId: string;
  readonly price: string;
  readonly hasImage: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const normalizedName = input.name.trim();

  if (normalizedName.length === 0) {
    errors.name = "Product Name is required.";
  } else if (normalizedName.length > NAME_MAX_LENGTH) {
    errors.name = `Product Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  }

  if (!/^\d+$/u.test(input.categoryId.trim())) {
    errors.categoryId = "Choose a category.";
  }

  const priceError = validatePriceInput(input.price);
  if (priceError) {
    errors.price = priceError;
  }

  // `CreateProductDto` requires `image`, so creation is blocked without one.
  if (!input.hasImage) {
    errors.image = "Upload a product image before saving.";
  }

  return errors;
}

function sameIdSet(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const rightSet = new Set(right);
  return left.every((id) => rightSet.has(id));
}
