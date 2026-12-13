"use client";

import { useQueryClient } from "@tanstack/react-query";
import { getSession, useSession } from "next-auth/react";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { realtimeOrigin, startRealtime } from "@/lib/socket";

const RealtimeContext = createContext({ connected: false });

/** `connected` is true while the push socket is up; screens then poll slowly. */
export const useRealtime = () => useContext(RealtimeContext);

/** The refresh token never reaches the browser; the session only carries the access token. */
async function currentAccessToken(): Promise<string | undefined> {
  const session = await getSession();
  return session && !session.error ? session.accessToken : undefined;
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const origin = realtimeOrigin();
    if (status !== "authenticated" || !origin) return;
    return startRealtime({
      origin,
      getToken: currentAccessToken,
      onConnectionChange: setConnected,
      onEvent: (event, payload) => {
        if (event !== "support") return;
        void queryClient.invalidateQueries({
          queryKey: ["admin", "support-inbox"],
        });
        const { userId } = payload as { userId?: string };
        if (userId)
          void queryClient.invalidateQueries({
            queryKey: ["admin", "support", userId],
          });
      },
    });
  }, [status, queryClient]);

  return (
    <RealtimeContext.Provider value={{ connected }}>
      {children}
    </RealtimeContext.Provider>
  );
}
