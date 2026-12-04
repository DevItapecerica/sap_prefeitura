import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import AppError from "../../appError.js";
import ErrorHook from "../ErrorHook.js";
import { HttpRequestFailedEvent } from "../../event/http-request-failed.events.js";
import { HTTP_REQUEST_FAILED_EVENT } from "../../event/http-request-failed.events.js";
import { makeHttpRequestFailedEventSubscriber } from "../../../factories/http-request-failed-events.factory.js";

const makeServer = async (
  statusCode: number,
  failureAction: "LOGIN_FAILED" | "CREATE" | "UPDATE" | "VIEW",
  omitRequestedChanges = false,
) => {
  const app = Fastify({ logger: false });
  await app.register(ErrorHook);
  app.post(
    "/resource/:id",
    {
      config: {
        audit: {
          failureAction,
          omitRequestedChanges,
          module: failureAction === "LOGIN_FAILED" ? "auth" : "test",
          resourceType:
            failureAction === "LOGIN_FAILED" ? "session" : "resource",
          resourceIdParam: "id",
        },
      },
    },
    async () => {
      throw new AppError("declared failure", statusCode, "DECLARED_ERROR");
    },
  );
  return app;
};

test("ErrorHook publica login inválido sem credencial", async () => {
  const events: HttpRequestFailedEvent[] = [];
  const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
    HTTP_REQUEST_FAILED_EVENT,
    (event) => {
      events.push(event);
    },
  );
  const app = await makeServer(401, "LOGIN_FAILED");

  try {
    const response = await app.inject({
      method: "POST",
      url: "/resource/login",
      payload: { email: "user@example.com", password: "secret" },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().message, "declared failure");
    assert.equal(events[0]?.action, "LOGIN_FAILED");
    assert.equal(events[0]?.errorMessage, "declared failure");
    assert.equal(events[0]?.attemptedIdentity, "user@example.com");
    assert.equal(events[0]?.requestedChanges, undefined);
  } finally {
    unsubscribe();
    await app.close();
  }
});

test("ErrorHook omits FT questionnaire and bank payloads but preserves the message in errors and audit", async (t) => {
  const events: HttpRequestFailedEvent[] = [];
  const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
    HTTP_REQUEST_FAILED_EVENT,
    (event) => {
      events.push(event);
    },
  );
  const app = await makeServer(422, "UPDATE", true);
  const logs: unknown[] = [];
  app.addHook("onRequest", async (request) => {
    t.mock.method(request.log, "error", (entry: unknown) => {
      logs.push(entry);
    });
  });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/resource/7",
      payload: {
        respostas: { desempregado: true },
        payment_info: { conta: "12345" },
      },
    });
    assert.equal(response.statusCode, 422);
    assert.equal(events[0].requestedChanges, undefined);
    assert.equal(events[0].resourceId, "7");
    assert.equal(events[0].errorMessage, "declared failure");
    assert.equal(response.json().message, "declared failure");
    assert.deepEqual((logs[0] as any).err, {
      statusCode: 422,
      code: "DECLARED_ERROR",
      message: "declared failure",
    });
    assert.equal(JSON.stringify(logs).includes("12345"), false);
  } finally {
    unsubscribe();
    await app.close();
  }
});

test("protected error logs and audit never expose internal exception messages", async (t) => {
  const app = Fastify({ logger: false });
  const logs: unknown[] = [],
    events: HttpRequestFailedEvent[] = [];
  const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
    HTTP_REQUEST_FAILED_EVENT,
    (event) => {
      events.push(event);
    },
  );
  await app.register(ErrorHook);
  app.addHook("onRequest", async (request) => {
    t.mock.method(request.log, "error", (entry: unknown) => {
      logs.push(entry);
    });
  });
  app.post(
    "/protected",
    {
      config: {
        audit: {
          failureAction: "UPDATE",
          module: "ft-edital",
          resourceType: "participacao",
          omitRequestedChanges: true,
        },
      },
    },
    async () => {
      throw new Error("SQL password=secret");
    },
  );
  try {
    const response = await app.inject({ method: "POST", url: "/protected" });
    assert.equal(response.statusCode, 500);
    assert.equal(response.json().message, "Erro interno");
    assert.equal(events[0].errorMessage, "Erro interno");
    assert.equal((logs[0] as any).err.message, "Erro interno");
    assert.equal(JSON.stringify(logs).includes("secret"), false);
  } finally {
    unsubscribe();
    await app.close();
  }
});

test("ErrorHook converte 401 e 403 em acesso negado", async () => {
  for (const statusCode of [401, 403]) {
    const events: HttpRequestFailedEvent[] = [];
    const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
      HTTP_REQUEST_FAILED_EVENT,
      (event) => {
        events.push(event);
      },
    );
    const app = await makeServer(statusCode, "VIEW");
    try {
      await app.inject({ method: "POST", url: "/resource/42" });
      assert.equal(events[0]?.action, "ACCESS_DENIED");
      assert.equal(events[0]?.resourceId, "42");
    } finally {
      unsubscribe();
      await app.close();
    }
  }
});

test("ErrorHook preserva ação e alterações solicitadas nas demais falhas", async () => {
  const events: HttpRequestFailedEvent[] = [];
  const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
    HTTP_REQUEST_FAILED_EVENT,
    (event) => {
      events.push(event);
    },
  );
  const app = await makeServer(422, "UPDATE");

  try {
    const response = await app.inject({
      method: "POST",
      url: "/resource/7",
      payload: { name: "new value", password: "must be sanitized downstream" },
    });
    assert.equal(response.statusCode, 422);
    assert.equal(response.json().message, "declared failure");
    assert.equal(events[0]?.action, "UPDATE");
    assert.equal(events[0]?.errorMessage, "declared failure");
    assert.deepEqual(events[0]?.requestedChanges, {
      name: "new value",
      password: "must be sanitized downstream",
    });
  } finally {
    unsubscribe();
    await app.close();
  }
});

test("falha ao publicar auditoria não substitui o erro HTTP original", async () => {
  const unsubscribe = makeHttpRequestFailedEventSubscriber().subscribe(
    HTTP_REQUEST_FAILED_EVENT,
    () => {
      throw new Error("audit unavailable");
    },
  );
  const app = await makeServer(400, "CREATE");

  try {
    const response = await app.inject({
      method: "POST",
      url: "/resource/1",
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().code, "DECLARED_ERROR");
  } finally {
    unsubscribe();
    await app.close();
  }
});

test("ErrorHook preserves operational HTTP statuses and logs only normalized routes", async (t) => {
  for (const status of [401, 403, 422, 500, 502, 503, 599, 399, 600, 502.5]) {
    const app = Fastify({ logger: false });
    const logs: unknown[] = [];
    await app.register(ErrorHook);
    app.addHook("onRequest", async (request) => {
      t.mock.method(request.log, "error", (entry: unknown) => {
        logs.push(entry);
      });
    });
    app.get("/failure/:id", async () => {
      throw new AppError("declared", status, "KNOWN_ERROR");
    });
    const response = await app.inject(
      "/failure/42?cpf=12345678900&token=synthetic-secret",
    );
    const expected =
      Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
    assert.equal(response.statusCode, expected);
    assert.equal(response.json().code, "KNOWN_ERROR");
    assert.equal(
      response.json().message,
      expected >= 500 ? "Erro interno" : "declared",
    );
    assert.equal((logs[0] as { route: string }).route, "/failure/:id");
    assert.equal(JSON.stringify(logs).includes("12345678900"), false);
    assert.equal(JSON.stringify(logs).includes("synthetic-secret"), false);
    await app.close();
  }
});
