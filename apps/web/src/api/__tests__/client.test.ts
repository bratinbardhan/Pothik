import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  getWsBaseUrl,
  isApiClientError,
  pothikApi,
  requestBlob,
  requestJson,
  type HealthResponse,
} from "@/api";

function createJsonResponse(
  body: unknown,
  init: ResponseInit = {}
): Response {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new Response(JSON.stringify(body), {
    ...init,
    headers,
  });
}

describe("Typed API client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("resolves typed JSON and strips trailing slashes from baseUrl", async () => {
    const mockHealth: HealthResponse = {
      status: "ok",
      service: "pothik-api",
      version: "2.6.0",
      journal_mode: "wal",
      seed_destinations: 12,
      tables: ["trip_rooms", "expenses", "room_ops"],
      features: ["F22_constraints", "F23_offline_sync"],
    };

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      createJsonResponse(mockHealth, {
        status: 200,
        headers: { "X-Request-ID": "req-health-01" },
      })
    );

    const data = await requestJson<HealthResponse>("/api/health", {
      baseUrl: "http://127.0.0.1:8000///",
      fetchImpl: fetchMock,
    });

    expect(data).toEqual(mockHealth);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstCall = fetchMock.mock.calls[0];
    expect(firstCall?.[0]).toBe("http://127.0.0.1:8000/api/health");
    expect(firstCall?.[1]?.method).toBe("GET");
  });

  it("classifies AbortController timeout as TIMEOUT with isOffline=true", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true }
          );
        })
    );

    let caught: unknown;
    try {
      await requestJson("/api/routes/plan", {
        method: "POST",
        body: { origin: "Siliguri", destination: "Darjeeling" },
        baseUrl: "http://127.0.0.1:8000",
        timeoutMs: 25,
        fetchImpl: fetchMock,
      });
    } catch (err) {
      caught = err;
    }

    expect(isApiClientError(caught)).toBe(true);
    const apiErr = caught as ApiClientError;
    expect(apiErr.code).toBe("TIMEOUT");
    expect(apiErr.isOffline).toBe(true);
    expect(apiErr.status).toBeNull();
    expect(apiErr.userMessage).toMatch(/timed out/i);
    expect(apiErr.userMessage).not.toMatch(/SQLite|WAL|IndexedDB|Dexie|op_id|client_uuid/i);
  });

  it("classifies caller-initiated AbortSignal abort as ABORTED with isOffline=false", async () => {
    const caller = new AbortController();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => {
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true }
          );
        })
    );

    const requestPromise = requestJson("/api/trending-picks", {
      baseUrl: "http://127.0.0.1:8000",
      signal: caller.signal,
      timeoutMs: 5000,
      fetchImpl: fetchMock,
    });
    caller.abort();

    let caught: unknown;
    try {
      await requestPromise;
    } catch (err) {
      caught = err;
    }

    expect(isApiClientError(caught)).toBe(true);
    const apiErr = caught as ApiClientError;
    expect(apiErr.code).toBe("ABORTED");
    expect(apiErr.isOffline).toBe(false);
  });

  it("classifies network TypeError failure as OFFLINE with isOffline=true", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("Failed to fetch"));

    let caught: unknown;
    try {
      await requestJson("/api/health", {
        baseUrl: "http://127.0.0.1:8000",
        fetchImpl: fetchMock,
      });
    } catch (err) {
      caught = err;
    }

    expect(isApiClientError(caught)).toBe(true);
    const apiErr = caught as ApiClientError;
    expect(apiErr.code).toBe("OFFLINE");
    expect(apiErr.isOffline).toBe(true);
    expect(apiErr.userMessage).toMatch(/offline/i);
  });

  it("classifies HTTP 429 with Retry-After and preserves X-Request-ID", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      createJsonResponse(
        { detail: "Rate limit exceeded" },
        {
          status: 429,
          headers: {
            "Retry-After": "45",
            "X-Request-ID": "req-rate-429",
          },
        }
      )
    );

    let caught: unknown;
    try {
      await requestJson("/api/routes/proactive-check", {
        method: "POST",
        body: { origin: "Siliguri", destination: "Gangtok" },
        baseUrl: "http://127.0.0.1:8000",
        fetchImpl: fetchMock,
      });
    } catch (err) {
      caught = err;
    }

    expect(isApiClientError(caught)).toBe(true);
    const apiErr = caught as ApiClientError;
    expect(apiErr.code).toBe("RATE_LIMITED");
    expect(apiErr.status).toBe(429);
    expect(apiErr.retryAfterSec).toBe(45);
    expect(apiErr.requestId).toBe("req-rate-429");
    expect(apiErr.isOffline).toBe(false);
    expect(apiErr.userMessage).toMatch(/pause briefly/i);
  });

  it("classifies HTTP 422, 404 as CLIENT_ERROR and HTTP 503 as SERVER_ERROR", async () => {
    const responses = [
      createJsonResponse({ detail: "Invalid days" }, { status: 422 }),
      createJsonResponse({ detail: "Room missing" }, { status: 404 }),
      createJsonResponse({ detail: "DB busy" }, { status: 503 }),
    ];

    const expected: Array<{ code: ApiClientError["code"]; status: number }> = [
      { code: "CLIENT_ERROR", status: 422 },
      { code: "CLIENT_ERROR", status: 404 },
      { code: "SERVER_ERROR", status: 503 },
    ];

    for (let i = 0; i < responses.length; i += 1) {
      const response = responses[i];
      const spec = expected[i];
      if (!response || !spec) {
        continue;
      }
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
      let caught: unknown;
      try {
        await requestJson("/api/health", {
          baseUrl: "http://127.0.0.1:8000",
          fetchImpl: fetchMock,
        });
      } catch (err) {
        caught = err;
      }
      expect(isApiClientError(caught)).toBe(true);
      const apiErr = caught as ApiClientError;
      expect(apiErr.code).toBe(spec.code);
      expect(apiErr.status).toBe(spec.status);
      expect(apiErr.isOffline).toBe(false);
    }
  });

  it("parses binary Blob responses and extracts Content-Disposition filename", async () => {
    const pdfBlob = new Blob(["%PDF-1.4 Pothik"], { type: "application/pdf" });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(pdfBlob, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="pothik-field-dossier-gangtok.pdf"',
          "X-Request-ID": "req-dossier-01",
        },
      })
    );

    const result = await requestBlob("/api/dossier/export", {
      method: "POST",
      body: { origin: "Siliguri", destination: "Gangtok" },
      baseUrl: "http://127.0.0.1:8000",
      fetchImpl: fetchMock,
    });

    expect(result.filename).toBe("pothik-field-dossier-gangtok.pdf");
    expect(result.requestId).toBe("req-dossier-01");
    expect(result.blob.size).toBeGreaterThan(0);
    expect(result.blob.type).toBe("application/pdf");
  });

  it("derives WebSocket URLs cleanly for https and http origins", () => {
    expect(getWsBaseUrl("https://api.pothik.example.com/")).toBe(
      "wss://api.pothik.example.com"
    );
    expect(getWsBaseUrl("http://127.0.0.1:8000///")).toBe(
      "ws://127.0.0.1:8000"
    );
  });

  it("wires pothikApi wrappers to exact FastAPI backend endpoint paths", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/dossier/export")) {
        return new Response(new Blob(["%PDF"], { type: "application/pdf" }), {
          status: 200,
        });
      }
      return createJsonResponse({ ok: true }, { status: 200 });
    });

    const opts = {
      baseUrl: "http://127.0.0.1:8000",
      fetchImpl: fetchMock,
    };

    await pothikApi.getHealth(opts);
    await pothikApi.parseVibePlan({ prompt: "3 days in Darjeeling" }, opts);
    await pothikApi.getBudgetOptions({ origin: "Siliguri", days: 3 }, opts);
    await pothikApi.getItineraryDetails({ destination: "Darjeeling" }, opts);
    await pothikApi.planRoutes({ origin: "Siliguri", destination: "Gangtok" }, opts);
    await pothikApi.replanRoutes({ origin: "Siliguri", destination: "Gangtok" }, opts);
    await pothikApi.checkProactiveDisruptions({ destination: "Gangtok" }, opts);
    await pothikApi.getRoom(" gtk-5501 ", opts);
    await pothikApi.syncRoomOps(
      "gtk-5501",
      { client_id: "device-a", ops: [] },
      opts
    );
    await pothikApi.exportFieldDossier({ destination: "Gangtok" }, opts);
    await pothikApi.getHotPicks({ origin: "Siliguri" }, opts);
    await pothikApi.searchPlaces({ q: "Kurseong", limit: 4 }, opts);

    const calledUrls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(calledUrls).toEqual([
      "http://127.0.0.1:8000/api/health",
      "http://127.0.0.1:8000/api/plan/vibe",
      "http://127.0.0.1:8000/api/plan/budget-options",
      "http://127.0.0.1:8000/api/itinerary/details",
      "http://127.0.0.1:8000/api/routes/plan",
      "http://127.0.0.1:8000/api/routes/replan",
      "http://127.0.0.1:8000/api/routes/proactive-check",
      "http://127.0.0.1:8000/api/rooms/GTK-5501",
      "http://127.0.0.1:8000/api/rooms/GTK-5501/sync-ops",
      "http://127.0.0.1:8000/api/dossier/export",
      "http://127.0.0.1:8000/api/trending-picks?origin=Siliguri",
      "http://127.0.0.1:8000/api/geo/search?q=Kurseong&limit=4",
    ]);
  });
});
