"use client";

import { useEffect, useRef, useState } from "react";
import type { TrackingStatus } from "@/types";

export interface BusWsUpdate {
  type: string;
  bus_id: string;
  bus_number: string;
  latitude: number;
  longitude: number;
  timestamp: string;
  tracking_source: string;
  is_simulated: boolean;
  tracking_status: TrackingStatus;
}

const WS_BASE_URL =
  process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000";

export function useBusWebSocket(
  onUpdate: (update: BusWsUpdate) => void,
  busId?: string
) {
  const [connected, setConnected] = useState(false);
  const callbackRef = useRef(onUpdate);
  callbackRef.current = onUpdate;

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const path = busId ? `/ws/buses/${encodeURIComponent(busId)}` : "/ws/buses";
      try {
        ws = new WebSocket(`${WS_BASE_URL}${path}`);
        ws.onopen = () => {
          if (!unmounted) setConnected(true);
        };
        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as BusWsUpdate;
            if (payload?.bus_id) {
              callbackRef.current(payload);
            }
          } catch {
            // ignore malformed message
          }
        };
        ws.onclose = () => {
          if (!unmounted) {
            setConnected(false);
            reconnectTimer = setTimeout(connect, 3500);
          }
        };
        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        if (!unmounted) {
          setConnected(false);
          reconnectTimer = setTimeout(connect, 4000);
        }
      }
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [busId]);

  return { connected };
}
