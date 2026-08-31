"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PageContainer } from "@/components/shell/page-container";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { useAuthenticatedTransport } from "@/features/auth/ui/auth-provider";
import { ApiRequestError } from "@/lib/api/errors/api-error";
import { createCategoryApi } from "../api/category-api";
import type { CategoryRecord } from "../model/category";
import { mapCategoryLoadError } from "../model/category-errors";
import { CategoryForm } from "./category-form";

export function CategoryEditScreen() {
  const params = useParams<{ id: string }>();
  const transport = useAuthenticatedTransport();
  const api = useMemo(() => createCategoryApi(transport), [transport]);
  const categoryId = parseCategoryId(params.id);
  const [reloadKey, setReloadKey] = useState(0);
  const [requestState, setRequestState] = useState<CategoryEditRequestState | null>(null);
  const requestKey = categoryId === null ? "invalid" : `${categoryId}:${reloadKey}`;
  const requestIsCurrent = requestState?.key === requestKey;
  const category = requestIsCurrent ? requestState.category : null;
  const error = requestIsCurrent ? requestState.error : null;
  const notFound = categoryId === null || (requestIsCurrent && requestState.notFound);
  const loading = categoryId !== null && !requestIsCurrent;

  useEffect(() => {
    if (categoryId === null) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    void api
      .getCategory(categoryId, controller.signal)
      .then((result) => {
        if (active && !controller.signal.aborted) {
          setRequestState({ key: requestKey, category: result, error: null, notFound: false });
        }
      })
      .catch((caught: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (caught instanceof ApiRequestError && caught.details.status === 404) {
          setRequestState({ key: requestKey, category: null, error: null, notFound: true });
          return;
        }
        setRequestState({ key: requestKey, category: null, error: mapCategoryLoadError(caught), notFound: false });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, categoryId, requestKey]);

  if (loading) {
    return <CategoryEditState title="Loading category..." description="Retrieving the current category snapshot." status />;
  }

  if (notFound) {
    return (
      <CategoryEditState
        title="Category not found"
        description="This category does not exist or is no longer available."
        action={<Link href="/admin/categories" className="nash-button nash-button--secondary nash-button--md">Back to Categories</Link>}
      />
    );
  }

  if (error || !category) {
    return (
      <CategoryEditState
        title="Category could not be loaded"
        description={error ?? "The category response was unavailable."}
        action={<Button type="button" variant="secondary" onClick={() => setReloadKey((value) => value + 1)}>Retry</Button>}
        alert
      />
    );
  }

  return (
    <PageContainer>
      <CategoryForm mode="edit" api={api} initial={category} />
    </PageContainer>
  );
}

interface CategoryEditRequestState {
  readonly key: string;
  readonly category: CategoryRecord | null;
  readonly error: string | null;
  readonly notFound: boolean;
}

function CategoryEditState({
  title,
  description,
  action,
  status = false,
  alert = false,
}: {
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
  readonly status?: boolean;
  readonly alert?: boolean;
}) {
  return (
    <PageContainer>
      <PageHeader eyebrow="Catalogue / Categories" title="Edit Category" />
      <section className="nash-empty-state" role={alert ? "alert" : status ? "status" : undefined} aria-live={status ? "polite" : undefined}>
        <h2>{title}</h2>
        <p>{description}</p>
        {action ? <div>{action}</div> : null}
      </section>
    </PageContainer>
  );
}

function parseCategoryId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/u.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
