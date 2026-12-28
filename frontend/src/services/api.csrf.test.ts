import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";

describe("apiRequest CSRF recovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renews an expired token and retries an unsafe request only once", async () => {
    let cookie = "XSRF-TOKEN=stale";
    vi.stubGlobal("document", {
      get cookie() {
        return cookie;
      },
      set cookie(value: string) {
        cookie = value.split(";")[0];
      },
    });

    const requestTokens: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/auth/csrf")) {
        cookie = "XSRF-TOKEN=fresh";
        return new Response("{}", { status: 200 });
      }

      requestTokens.push(new Headers(init?.headers).get("X-XSRF-TOKEN") ?? "");
      if (requestTokens.length === 1) return new Response(null, { status: 403 });
      return new Response('{"id":42}', { status: 201 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiRequest<{ id: number }>("/unidades/captura", {
      method: "POST",
      body: JSON.stringify({ clave: "45664" }),
    });

    expect(result).toEqual({ id: 42 });
    expect(requestTokens).toEqual(["stale", "fresh"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("reports a remaining 403 without repeating the write again", async () => {
    let cookie = "XSRF-TOKEN=stale";
    vi.stubGlobal("document", {
      get cookie() {
        return cookie;
      },
      set cookie(value: string) {
        cookie = value.split(";")[0];
      },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/auth/csrf")) {
        cookie = "XSRF-TOKEN=fresh";
        return new Response("{}", { status: 200 });
      }
      return new Response(null, { status: 403 });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/unidades/captura", {
      method: "POST",
      body: JSON.stringify({ clave: "45664" }),
    })).rejects.toThrow("Acceso denegado (403). Tu perfil no tiene permiso para esta acción.");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
