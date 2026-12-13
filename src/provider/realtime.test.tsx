import { EventEmitter } from "events";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { getSession, useSession } from "next-auth/react";
import { io } from "socket.io-client";
import { pollInterval } from "@/features/support/SupportInbox";
import { RealtimeProvider, useRealtime } from "./RealtimeProvider";

class FakeSocket extends EventEmitter {
  disconnect = jest.fn();
  constructor(
    readonly url: string,
    readonly opts: { auth: { token: string }; transports: string[] },
  ) {
    super();
  }
}

jest.mock("socket.io-client", () => ({ io: jest.fn() }));
jest.mock("next-auth/react", () => ({
  useSession: jest.fn(),
  getSession: jest.fn(),
}));

const sockets: FakeSocket[] = [];
const ioMock = jest.mocked(io);
const useSessionMock = jest.mocked(useSession);
const getSessionMock = jest.mocked(getSession);

function Probe() {
  return <p>{useRealtime().connected ? "online" : "offline"}</p>;
}
function setup(client = new QueryClient()) {
  render(
    <QueryClientProvider client={client}>
      <RealtimeProvider>
        <Probe />
      </RealtimeProvider>
    </QueryClientProvider>,
  );
  return client;
}
const flush = () => act(async () => {});

beforeEach(() => {
  jest.useFakeTimers();
  sockets.length = 0;
  process.env.NEXT_PUBLIC_BACKEND_API_URL = "https://api.test/api/v1";
  ioMock.mockImplementation(((url: string, opts: never) => {
    const s = new FakeSocket(url, opts);
    sockets.push(s);
    return s;
  }) as never);
});
afterEach(() => {
  jest.useRealTimers();
  jest.resetAllMocks();
});

const authed = (token = "t1") => {
  useSessionMock.mockReturnValue({ status: "authenticated" } as never);
  getSessionMock.mockResolvedValue({ accessToken: token } as never);
};

it("does not connect when unauthenticated", async () => {
  useSessionMock.mockReturnValue({ status: "unauthenticated" } as never);
  setup();
  await flush();
  expect(ioMock).not.toHaveBeenCalled();
});

it("connects to the API origin with only the access token", async () => {
  authed();
  setup();
  await flush();
  expect(ioMock).toHaveBeenCalledTimes(1);
  expect(sockets[0].url).toBe("https://api.test");
  expect(sockets[0].opts.auth).toEqual({ token: "t1" });
  expect(sockets[0].opts.transports).toEqual(["websocket"]);
  expect(screen.getByText("offline")).toBeInTheDocument();
  act(() => void sockets[0].emit("connect"));
  expect(screen.getByText("online")).toBeInTheDocument();
});

it("reconnects with a fresh token after `unauthorized`", async () => {
  authed("old");
  setup();
  await flush();
  act(() => void sockets[0].emit("connect"));
  getSessionMock.mockResolvedValue({ accessToken: "new" } as never);
  act(() => void sockets[0].emit("unauthorized"));
  expect(screen.getByText("offline")).toBeInTheDocument();
  await act(async () => {
    jest.advanceTimersByTime(1_000);
  });
  expect(sockets).toHaveLength(2);
  expect(sockets[1].opts.auth).toEqual({ token: "new" });
});

it("stops retrying after repeated failures", async () => {
  authed();
  setup();
  await flush();
  for (let i = 0; i < 20; i++) {
    sockets[sockets.length - 1].emit("connect_error");
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
  }
  expect(sockets.length).toBe(9);
});

it("invalidates the inbox and the open thread on `support`", async () => {
  authed();
  const client = new QueryClient();
  const spy = jest.spyOn(client, "invalidateQueries");
  setup(client);
  await flush();
  act(() => void sockets[0].emit("support", { userId: "u9" }));
  expect(spy).toHaveBeenCalledWith({ queryKey: ["admin", "support-inbox"] });
  expect(spy).toHaveBeenCalledWith({ queryKey: ["admin", "support", "u9"] });
});

it("closes the socket on unmount", async () => {
  authed();
  const { unmount } = render(
    <QueryClientProvider client={new QueryClient()}>
      <RealtimeProvider>
        <Probe />
      </RealtimeProvider>
    </QueryClientProvider>,
  );
  await flush();
  unmount();
  expect(sockets[0].disconnect).toHaveBeenCalled();
});

it("polls slowly only while connected", () => {
  expect(pollInterval(true, 5_000)).toBe(60_000);
  expect(pollInterval(false, 5_000)).toBe(5_000);
  expect(pollInterval(false, 20_000)).toBe(20_000);
});
