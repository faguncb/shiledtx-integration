"use client";

import dynamic from "next/dynamic";

export const AppLoader = dynamic(() => import("./providers").then((mod) => mod.App), {
  ssr: false,
  loading: () => <p className="loading">Loading the integration…</p>,
});
