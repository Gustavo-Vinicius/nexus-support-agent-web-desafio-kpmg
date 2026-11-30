"use client";

import { BASE_PATH } from "@/config";

import type { HttpRequestOptions } from "./types";

/** Encaminha para /api/proxy; o cookie ACCESS_TOKEN vira Bearer no servidor. */
export async function clientFetch(url: string, init?: HttpRequestOptions) {
  return fetch(`${BASE_PATH}/api/proxy${url}`, {
    ...init,
    credentials: "include",
  });
}
