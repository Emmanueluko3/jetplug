import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { AuthResolver } from "./auth.resolver";
import { AuthService } from "./auth.service";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { SmsService } from "./sms.service";

interface UserRow {
  id: string;
  email: string | null;
  phone: string | null;
  passwordHash: string | null;
  role: string;
  isActive: boolean;
  isVerified: boolean;
  firstName: string | null;
  lastName: string | null;
}

interface ClientRow {
  id: string;
  userId: string;
  clientKey: string;
  clientEmail: string | null;
  name: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
}

interface SessionRow {
  id: string;
  userId: string;
  clientId: string;
  sessionToken: string;
  refreshTokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface SessionWhere {
  id?: string;
  userId?: string;
  clientId?: string;
  refreshTokenHash?: string;
  revokedAt?: null;
  expiresAt?: { gt?: Date };
}

interface InMemoryPrismaMock {
  user: {
    findFirst: jest.Mock<Promise<UserRow | null>, [{ where?: { email?: string | { equals?: string } } }]>;
    findUnique: jest.Mock<Promise<UserRow | null>, [{ where: { id?: string; email?: string } }]>;
    create: jest.Mock<Promise<UserRow>, [{ data: Partial<UserRow> }]>;
  };
  client: {
    findFirst: jest.Mock<
      Promise<(ClientRow & { user?: UserRow }) | null>,
      [{ where?: Record<string, unknown>; include?: { user?: boolean } }]
    >;
    findUnique: jest.Mock<
      Promise<ClientRow | null>,
      [{ where?: { userId_clientKey?: { userId: string; clientKey: string } } }]
    >;
    upsert: jest.Mock<
      Promise<ClientRow>,
      [{
        where: { userId_clientKey: { userId: string; clientKey: string } };
        update: Partial<ClientRow>;
        create: Partial<ClientRow> & { userId: string; clientKey: string };
      }]
    >;
    update: jest.Mock<Promise<ClientRow>, [{ where: { id: string }; data: Partial<ClientRow> }]>;
  };
  authSession: {
    findFirst: jest.Mock<Promise<SessionRow | null>, [{ where: SessionWhere }]>;
    upsert: jest.Mock<
      Promise<SessionRow>,
      [{
        where: { userId_clientId: { userId: string; clientId: string } };
        update: Partial<SessionRow>;
        create: Partial<SessionRow> & {
          userId: string;
          clientId: string;
          sessionToken: string;
          refreshTokenHash: string;
          expiresAt: Date;
        };
      }]
    >;
    updateMany: jest.Mock<Promise<{ count: number }>, [{ where: SessionWhere; data: Partial<SessionRow> }]>;
  };
  $transaction: jest.Mock<Promise<unknown>, [(tx: InMemoryPrismaMock) => Promise<unknown>]>;
}

function createInMemoryPrisma(seed: {
  users?: UserRow[];
  clients?: ClientRow[];
  sessions?: SessionRow[];
}) {
  const users: UserRow[] = [...(seed.users ?? [])];
  const clients: ClientRow[] = [...(seed.clients ?? [])];
  const sessions: SessionRow[] = [...(seed.sessions ?? [])];
  let idSeq = 1;
  let txQueue: Promise<unknown> = Promise.resolve();

  const matchesSessionWhere = (row: SessionRow, where: SessionWhere) => {
    if (where.id !== undefined && row.id !== where.id) return false;
    if (where.userId !== undefined && row.userId !== where.userId) return false;
    if (where.clientId !== undefined && row.clientId !== where.clientId) return false;
    if (where.refreshTokenHash !== undefined && row.refreshTokenHash !== where.refreshTokenHash) return false;
    if (where.revokedAt === null && row.revokedAt !== null) return false;
    if (where.expiresAt?.gt && !(row.expiresAt > where.expiresAt.gt)) return false;
    return true;
  };

  const api: InMemoryPrismaMock = {
    user: {
      findFirst: jest.fn(async ({ where }) => {
        const emailFilter = where?.email;
        const target = typeof emailFilter === "object" ? emailFilter.equals?.toLowerCase() : undefined;
        if (target) {
          return users.find((u) => u.email?.toLowerCase() === target) ?? null;
        }
        return users.find((u) => u.email === emailFilter) ?? null;
      }),
      findUnique: jest.fn(async ({ where }) => {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.email) return users.find((u) => u.email === where.email) ?? null;
        return null;
      }),
      create: jest.fn(async ({ data }) => {
        if (users.some((u) => u.email && u.email === data.email)) {
          throw new Error("Unique constraint failed on the fields: (`email`)");
        }
        const created: UserRow = {
          id: `usr_${idSeq++}`,
          email: data.email ?? null,
          phone: data.phone ?? null,
          passwordHash: data.passwordHash ?? null,
          role: data.role ?? "USER",
          isActive: data.isActive ?? true,
          isVerified: data.isVerified ?? false,
          firstName: data.firstName ?? null,
          lastName: data.lastName ?? null,
        };
        users.push(created);
        return created;
      }),
    },
    client: {
      findFirst: jest.fn(async ({ where }) => {
        const clientKey = where?.clientKey as string | undefined;
        const isActive = where?.isActive as boolean | undefined;
        const userWhere = where?.user as { email?: { equals?: string }; isActive?: boolean } | undefined;
        const targetEmail = userWhere?.email?.equals?.toLowerCase();

        for (const client of clients) {
          if (clientKey && client.clientKey !== clientKey) continue;
          if (isActive !== undefined && client.isActive !== isActive) continue;
          const user = users.find((u) => u.id === client.userId);
          if (!user) continue;
          if (userWhere?.isActive !== undefined && user.isActive !== userWhere.isActive) continue;
          if (targetEmail && user.email?.toLowerCase() !== targetEmail) continue;
          return { ...client, user };
        }
        return null;
      }),
      findUnique: jest.fn(async ({ where }) => {
        const key = where?.userId_clientKey;
        if (!key) return null;
        return clients.find((c) => c.userId === key.userId && c.clientKey === key.clientKey) ?? null;
      }),
      upsert: jest.fn(async ({ where, update, create }) => {
        const key = where.userId_clientKey;
        const existing = clients.find(
          (c) => c.userId === key.userId && c.clientKey === key.clientKey,
        );
        if (existing) {
          Object.assign(existing, update);
          return { ...existing };
        }
        const created: ClientRow = {
          id: `cli_${idSeq++}`,
          userId: create.userId,
          clientKey: create.clientKey,
          clientEmail: create.clientEmail ?? null,
          name: create.name ?? null,
          isActive: create.isActive ?? true,
          lastLoginAt: create.lastLoginAt ?? null,
        };
        clients.push(created);
        return { ...created };
      }),
      update: jest.fn(async ({ where, data }) => {
        const existing = clients.find((c) => c.id === where.id);
        if (!existing) throw new Error("Record to update not found.");
        Object.assign(existing, data);
        return { ...existing };
      }),
    },
    authSession: {
      findFirst: jest.fn(async ({ where }) => {
        return sessions.find((s) => matchesSessionWhere(s, where)) ?? null;
      }),
      upsert: jest.fn(async ({ where, update, create }) => {
        const key = where.userId_clientId;
        const existing = sessions.find(
          (s) => s.userId === key.userId && s.clientId === key.clientId,
        );
        if (existing) {
          Object.assign(existing, update);
          return { ...existing };
        }
        const created: SessionRow = {
          id: `ses_${idSeq++}`,
          userId: create.userId,
          clientId: create.clientId,
          sessionToken: create.sessionToken,
          refreshTokenHash: create.refreshTokenHash,
          userAgent: create.userAgent ?? null,
          ipAddress: create.ipAddress ?? null,
          expiresAt: create.expiresAt,
          revokedAt: null,
        };
        sessions.push(created);
        return { ...created };
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        let count = 0;
        for (const s of sessions) {
          if (matchesSessionWhere(s, where)) {
            Object.assign(s, data);
            count++;
          }
        }
        return { count };
      }),
    },
    $transaction: jest.fn((fn: (tx: InMemoryPrismaMock) => Promise<unknown>) => {
      const run = txQueue.then(() => fn(api));
      txQueue = run.catch(() => undefined);
      return run;
    }),
  };

  return { prisma: api, users, clients, sessions };
}

describe("AuthService & AuthResolver (atomic session & post-migration login)", () => {
  let passwordHash: string;
  let jwtService: JwtService;
  let configService: ConfigService;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash("JetPlug123!", 4);
    jwtService = new JwtService({});
    configService = {
      getOrThrow: jest.fn((key: string) => {
        const map: Record<string, string> = {
          "auth.jwtSecret": "test-access-secret-at-least-32-chars",
          "auth.jwtRefreshSecret": "test-refresh-secret-at-least-32-chars",
          "auth.accessTokenTtl": "15m",
          "auth.refreshTokenTtl": "30d",
        };
        return map[key];
      }),
      get: jest.fn((key: string) => (key === "app.nodeEnv" ? "test" : undefined)),
    } as unknown as ConfigService;
  });

  function buildAuth(seed: Parameters<typeof createInMemoryPrisma>[0]) {
    const store = createInMemoryPrisma(seed);
    const usersService = new UsersService(store.prisma as unknown as PrismaService);
    const smsService = { sendOtp: jest.fn() } as unknown as SmsService;
    const authService = new AuthService(
      usersService,
      store.prisma as unknown as PrismaService,
      jwtService,
      configService,
      smsService,
    );
    const authResolver = new AuthResolver(
      authService,
      usersService,
      configService,
      jwtService,
    );
    return { ...store, authService, authResolver };
  }

  it("authenticates users that have active Client records (previously working flow)", async () => {
    const { authService } = buildAuth({
      users: [
        {
          id: "usr_new",
          email: "newuser@jetplug.ca",
          phone: null,
          passwordHash,
          role: "USER",
          isActive: true,
          isVerified: true,
          firstName: "New",
          lastName: "User",
        },
      ],
      clients: [
        {
          id: "cli_new",
          userId: "usr_new",
          clientKey: "web",
          clientEmail: "newuser@jetplug.ca",
          name: "web client",
          isActive: true,
          lastLoginAt: null,
        },
      ],
    });

    const res = await authService.login({ email: "newuser@jetplug.ca", password: "JetPlug123!" });

    expect(res.access).toBeTruthy();
    expect(res.clientId).toBe("cli_new");
    expect(res.client?.clientEmail).toBe("newuser@jetplug.ca");
  });

  it("handles concurrent logins for users with active Client records", async () => {
    const { authService, sessions } = buildAuth({
      users: [
        {
          id: "usr_1",
          email: "concurrent@jetplug.ca",
          phone: null,
          passwordHash,
          role: "USER",
          isActive: true,
          isVerified: true,
          firstName: "Con",
          lastName: "Current",
        },
      ],
      clients: [
        {
          id: "cli_1",
          userId: "usr_1",
          clientKey: "web",
          clientEmail: "concurrent@jetplug.ca",
          name: "web client",
          isActive: true,
          lastLoginAt: null,
        },
      ],
    });

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        authService.login(
          { email: "concurrent@jetplug.ca", password: "JetPlug123!" },
          { clientKey: "web", userAgent: "jest" },
        ),
      ),
    );

    expect(results).toHaveLength(5);
    expect(sessions).toHaveLength(1);

    const lastRefresh = results[results.length - 1].refresh;
    const rotated = await authService.refreshToken(lastRefresh);
    expect(rotated.access).toBeTruthy();
  });

  it("rotates refresh tokens atomically and rejects replay attempts", async () => {
    const { authService } = buildAuth({
      users: [
        {
          id: "usr_1",
          email: "rotate@jetplug.ca",
          phone: null,
          passwordHash,
          role: "CUSTOMER",
          isActive: true,
          isVerified: true,
          firstName: "Rotate",
          lastName: "User",
        },
      ],
      clients: [
        {
          id: "cli_1",
          userId: "usr_1",
          clientKey: "web",
          clientEmail: "rotate@jetplug.ca",
          name: "web client",
          isActive: true,
          lastLoginAt: null,
        },
      ],
    });

    const loginRes = await authService.login({ email: "rotate@jetplug.ca", password: "JetPlug123!" });
    const refreshed = await authService.refreshToken(loginRes.refresh);

    expect(refreshed.access).toBeTruthy();
    expect(refreshed.refresh).toBeTruthy();

    await expect(authService.refreshToken(loginRes.refresh)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it("delivers and clears HttpOnly refresh cookie via AuthResolver and revokes session on logout", async () => {
    const { authResolver, sessions } = buildAuth({
      users: [
        {
          id: "usr_cookie",
          email: "cookie@jetplug.ca",
          phone: null,
          passwordHash,
          role: "CUSTOMER",
          isActive: true,
          isVerified: true,
          firstName: "Cookie",
          lastName: "User",
        },
      ],
      clients: [
        {
          id: "cli_cookie",
          userId: "usr_cookie",
          clientKey: "web",
          clientEmail: "cookie@jetplug.ca",
          name: "web client",
          isActive: true,
          lastLoginAt: null,
        },
      ],
    });

    const cookieSpy = jest.fn();
    const clearCookieSpy = jest.fn();

    const loginResult = await authResolver.login(
      { email: "cookie@jetplug.ca", password: "JetPlug123!" },
      {
        req: { headers: { "user-agent": "Chrome" }, ip: "127.0.0.1" },
        res: { cookie: cookieSpy, clearCookie: clearCookieSpy },
      },
    );

    expect(cookieSpy).toHaveBeenCalledWith(
      "jetplug_refresh",
      loginResult.refresh,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/graphql",
      }),
    );

    const cookieRefresh = await authResolver.refreshToken(undefined, {
      req: {
        headers: {
          cookie: `jetplug_refresh=${encodeURIComponent(loginResult.refresh)}`,
        },
      },
      res: { cookie: cookieSpy, clearCookie: clearCookieSpy },
    });

    expect(cookieRefresh.access).toBeTruthy();

    const loggedOut = await authResolver.logout({
      req: {
        headers: {
          cookie: `jetplug_refresh=${encodeURIComponent(cookieRefresh.refresh)}`,
        },
      },
      res: { cookie: cookieSpy, clearCookie: clearCookieSpy },
    });

    expect(loggedOut).toBe(true);
    expect(clearCookieSpy).toHaveBeenCalledWith(
      "jetplug_refresh",
      expect.objectContaining({ httpOnly: true, path: "/graphql" }),
    );
    expect(sessions[0].revokedAt).toBeInstanceOf(Date);

    await expect(
      authResolver.refreshToken(undefined, {
        req: {
          headers: {
            cookie: `jetplug_refresh=${encodeURIComponent(cookieRefresh.refresh)}`,
          },
        },
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
