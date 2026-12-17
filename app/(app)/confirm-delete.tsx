"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

export default function ConfirmDelete({
  action,
  itemId,
  itemName,
  label,
  buttonClassName,
}: {
  action: (formData: FormData) => Promise<void>;
  itemId?: string | number;
  itemName: string;
  label?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleConfirm = () => {
    const fd = new FormData();
    if (itemId !== undefined) fd.set("id", String(itemId));
    startTransition(async () => {
      await action(fd);
      setOpen(false);
    });
  };

  const modal = open ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 text-left whitespace-normal">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={() => !pending && setOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900">Confirm Delete</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">{itemName}</span>? This action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => setOpen(false)}
            className="btn btn-secondary px-4 py-2 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={handleConfirm}
            className="btn bg-rose-600 px-4 py-2 text-xs text-white hover:bg-rose-700"
          >
            {pending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" />
                Yes, Delete
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonClassName ?? "btn btn-secondary px-2 py-1 text-xs text-rose-600"}
        title={`Delete ${itemName}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {label && <span>{label}</span>}
      </button>

      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
