"use server";

import { cookies } from "next/headers";

import { StorageKey } from "@/enum/storage-key.enum";

import { resolveServerApiBaseUrl } from "./api-base-url";
import type { HttpRequestOptions } from "./types";

/** Chama a API com Authorization: Bearer a partir do cookie ACCESS_TOKEN. */
export async function serverFetch(url: string, init?: HttpRequestOptions) {
  const cookieStore = await cookies();
  const token = cookieStore.get(StorageKey.ACCESS_TOKEN)?.value;

  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const baseUrl = resolveServerApiBaseUrl();

  return fetch(`${baseUrl}${url}`, {
    ...init,
    headers,
  });
}
