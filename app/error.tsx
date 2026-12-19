"use client";

import { useEffect } from "react";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-4 py-20 text-center">
      <h1 className="font-serif text-3xl text-zinc-100">Couldn&apos;t load gold prices</h1>
      <p className="mt-4 text-zinc-400">
        The price database didn&apos;t respond as expected. Please try again in a moment.
      </p>
      {error.digest ? (
        <p className="mt-2 text-xs text-zinc-600">Reference: {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="mx-auto mt-8 rounded-full bg-amber-500/20 px-5 py-2 text-sm font-medium text-amber-100 ring-1 ring-amber-500/30 transition hover:bg-amber-500/30"
      >
        Try again
      </button>
    </main>
  );
}
