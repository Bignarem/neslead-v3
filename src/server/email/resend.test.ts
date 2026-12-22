import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  hasResendEmailConfig,
  sendHostedInvitationEmail,
  sendHostedPasswordResetEmail,
  sendHostedVerificationEmail,
} from "./resend";

const { getOptionalEnvValueMock } = vi.hoisted(() => ({
  getOptionalEnvValueMock: vi.fn(),
}));

vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: getOptionalEnvValueMock,
}));

function setEnv(values: Record<string, string | undefined>) {
  getOptionalEnvValueMock.mockImplementation(
    async (name: string) => values[name],
  );
}

const resendRequestBodySchema = z.object({
  from: z.string(),
  to: z.string(),
  subject: z.string(),
  html: z.string(),
});

function parseResendRequestBody(init: RequestInit | undefined) {
  const body = init?.body;
  if (typeof body !== "string") {
    throw new Error("Expected Resend request body to be a string");
  }
  return resendRequestBodySchema.parse(JSON.parse(body));
}

function assertNoThirdPartyProviderNamed(text: string) {
  const lowercased = text.toLowerCase();
  expect(lowercased).not.toContain("resend");
  expect(lowercased).not.toContain("loops");
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
  setEnv({ RESEND_API_KEY: "re_test_123456" });
});

describe("hasResendEmailConfig", () => {
  it("is false without RESEND_API_KEY", async () => {
    setEnv({});
    await expect(hasResendEmailConfig()).resolves.toBe(false);
  });

  it("is true with RESEND_API_KEY", async () => {
    setEnv({ RESEND_API_KEY: "re_test_123456" });
    await expect(hasResendEmailConfig()).resolves.toBe(true);
  });
});

describe("sendHostedVerificationEmail", () => {
  it("posts to Resend with the confirmation link and neslead branding", async () => {
    await sendHostedVerificationEmail({
      email: "cliente@example.com",
      confirmationUrl: "https://neslead.com/verify/abc123",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer re_test_123456",
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    const body = parseResendRequestBody(init);
    expect(body.to).toBe("cliente@example.com");
    expect(body.from).toContain("neslead");
    expect(body.subject).toBe("Confirma tu correo en neslead");
    expect(body.html).toContain("https://neslead.com/verify/abc123");
    expect(body.html.toLowerCase()).toContain("neslead");
    // Some mail clients repaint link text in their own link colour; the label
    // carries its own white so it stays readable on the brand button.
    expect(body.html).toContain(
      '<span style="color: #ffffff;">Confirmar correo</span>',
    );
    expect(body.html).toContain(
      '<meta name="color-scheme" content="light only">',
    );

    assertNoThirdPartyProviderNamed(body.subject);
    assertNoThirdPartyProviderNamed(body.html);
    assertNoThirdPartyProviderNamed(body.from);
  });

  it("uses RESEND_FROM as the sender when it is set", async () => {
    setEnv({
      RESEND_API_KEY: "re_test_123456",
      RESEND_FROM: "neslead <hola@neslead.com>",
    });

    await sendHostedVerificationEmail({
      email: "cliente@example.com",
      confirmationUrl: "https://neslead.com/verify/abc123",
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(parseResendRequestBody(init).from).toBe(
      "neslead <hola@neslead.com>",
    );
  });
});

describe("sendHostedPasswordResetEmail", () => {
  it("posts to Resend with the reset link", async () => {
    await sendHostedPasswordResetEmail({
      email: "cliente@example.com",
      resetUrl: "https://neslead.com/reset/xyz789",
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = parseResendRequestBody(init);
    expect(body.to).toBe("cliente@example.com");
    expect(body.subject).toBe("Restablece tu contraseña de neslead");
    expect(body.html).toContain("https://neslead.com/reset/xyz789");

    assertNoThirdPartyProviderNamed(body.subject);
    assertNoThirdPartyProviderNamed(body.html);
  });
});

describe("sendHostedInvitationEmail", () => {
  it("posts to Resend with the invite link", async () => {
    await sendHostedInvitationEmail({
      email: "nuevo@example.com",
      inviteUrl: "https://neslead.com/accept-invitation/inv1",
      organizationName: "Agencia Demo",
      inviterName: "Neudys Sanchez",
      inviterEmail: "neudys@nesweb.net",
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = parseResendRequestBody(init);
    expect(body.to).toBe("nuevo@example.com");
    expect(body.subject).toBe("Te invitaron a neslead");
    expect(body.html).toContain("https://neslead.com/accept-invitation/inv1");

    assertNoThirdPartyProviderNamed(body.subject);
    assertNoThirdPartyProviderNamed(body.html);
  });

  it("escapes the names a member typed, so they cannot add a link", async () => {
    await sendHostedInvitationEmail({
      email: "nuevo@example.com",
      inviteUrl: "https://neslead.com/accept-invitation/inv1",
      organizationName: '<a href="https://evil.example">Entra aquí</a>',
      inviterName: "<b>Neudys</b>",
      inviterEmail: '"<i>x</i>"@example.com',
    });

    const { html } = parseResendRequestBody(fetchMock.mock.calls[0][1]);
    expect(html).not.toContain('<a href="https://evil.example"');
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<i>");
    expect(html).toContain("&quot;&lt;i&gt;x&lt;/i&gt;&quot;@example.com");
    expect(html).toContain(
      "&lt;a href=&quot;https://evil.example&quot;&gt;Entra aquí&lt;/a&gt;",
    );
  });
});

describe("error propagation", () => {
  it("throws when the API returns a non-2xx status instead of swallowing it", async () => {
    fetchMock.mockResolvedValue(
      new Response("invalid api key", { status: 401 }),
    );

    await expect(
      sendHostedVerificationEmail({
        email: "cliente@example.com",
        confirmationUrl: "https://neslead.com/verify/abc123",
      }),
    ).rejects.toThrow();
  });
});

// An upstream merge can put these two back on Loops' senders, and without
// LOOPS_API_KEY in the worker those emails would stop arriving silently.
describe("who sends verification, reset and invitation emails", () => {
  const namesImportedFrom = (file: string, module: string) =>
    [
      ...readFileSync(file, "utf8").matchAll(
        /import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g,
      ),
    ]
      .filter((match) => match[2] === module)
      .flatMap((match) => match[1].split(",").map((name) => name.trim()))
      .filter(Boolean);

  it.each(["src/lib/auth.ts", "src/serverFunctions/organization.ts"])(
    "%s imports them from resend.ts, not from loops.ts",
    (file) => {
      expect(
        namesImportedFrom(file, "@/server/email/loops").filter(
          (name) => name !== "upsertHostedSignupContact",
        ),
      ).toEqual([]);
      expect(
        namesImportedFrom(file, "@/server/email/resend").length,
      ).toBeGreaterThan(0);
    },
  );

  // NES: with no Loops key in the worker, loops.ts sends nothing. Read as
  // text: the deploy script runs under alchemy, not in this test runtime.
  it("the deploy forwards no LOOPS_* variable to the worker", () => {
    const code = readFileSync("deploy/alchemy/alchemy.run.ts", "utf8")
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    expect(code).not.toContain("LOOPS_");
  });
});
