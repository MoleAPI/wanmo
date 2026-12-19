"use client";

import { useElysiaQuery } from "@/lib/react-query/hooks";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import { useEffect, useRef, useState } from "react";

const TICKS_PER_MINUTE = 240;
const REQUEST_TICKS_PER_MINUTE = 75;

export function liveStatsRates(tokens: number, requests: number, tpm: number) {
  const avgTokensPerReq =
    requests > 0 && tokens > 0 ? Math.max(100, tokens / requests) : 2_000;
  const tokensPerTick = tpm / TICKS_PER_MINUTE;
  return {
    tokensPerTick,
    requestsPerTick: tpm / REQUEST_TICKS_PER_MINUTE / avgTokensPerReq,
    minTokenBatch:
      tokensPerTick >= 64
        ? 1
        : Math.max(48, Math.min(320, Math.round(avgTokensPerReq * 0.15))),
  };
}

export function stepLiveCount(
  carry: number,
  perTick: number,
  minBatch: number,
  random: number,
) {
  const sample = perTick * (0.5 + random);
  const total = carry + sample;
  const increment = total >= minBatch ? Math.floor(total) : 0;
  return { sample, increment, carry: total - increment };
}

export function deriveLiveTpm(recent: readonly number[]) {
  return recent.length > 0
    ? Math.round(
        (recent.reduce((sum, sample) => sum + sample, 0) * TICKS_PER_MINUTE) /
          recent.length,
      )
    : 0;
}

export const liveHighWater = (snapshot: number, highWater: number) =>
  Math.max(snapshot, highWater);

export function useLiveStats() {
  const { data } = useElysiaQuery(
    queryKeys.statsHistory(),
    () => rpc.api.ops.stats.history.get(),
    { refetchInterval: 60_000 },
  );
  const baseTokens = data?.token_used ?? 0;
  const baseRequests = data?.count ?? 0;
  const baseTpm = data?.avg_tpm ?? 0;
  const [live, setLive] = useState<{ tokens: number; requests: number } | null>(
    null,
  );
  const [liveTpm, setLiveTpm] = useState<{
    base: number;
    value: number;
  } | null>(null);
  const highWaterTokensRef = useRef(0);
  const highWaterRequestsRef = useRef(0);
  const tokenCarryRef = useRef(0);
  const requestCarryRef = useRef(0);
  const recentTokenIncrements = useRef<number[]>([]);

  useEffect(() => {
    highWaterTokensRef.current = liveHighWater(
      baseTokens,
      highWaterTokensRef.current,
    );
    highWaterRequestsRef.current = liveHighWater(
      baseRequests,
      highWaterRequestsRef.current,
    );
    recentTokenIncrements.current = [];
    let active = true;
    const publish = () =>
      setLive({
        tokens: highWaterTokensRef.current,
        requests: highWaterRequestsRef.current,
      });
    // Persist refreshed high waters even when traffic has stopped.
    queueMicrotask(() => {
      if (active) publish();
    });
    if (baseTpm <= 0)
      return () => {
        active = false;
      };

    const { tokensPerTick, requestsPerTick, minTokenBatch } = liveStatsRates(
      baseTokens,
      baseRequests,
      baseTpm,
    );

    const tokenInterval = setInterval(() => {
      const step = stepLiveCount(
        tokenCarryRef.current,
        tokensPerTick,
        minTokenBatch,
        Math.random(),
      );
      tokenCarryRef.current = step.carry;
      recentTokenIncrements.current.push(step.sample);
      if (recentTokenIncrements.current.length > TICKS_PER_MINUTE) {
        recentTokenIncrements.current.shift();
      }
      if (step.increment > 0) {
        highWaterTokensRef.current += step.increment;
        publish();
      }
    }, 250);

    const requestInterval = setInterval(() => {
      const step = stepLiveCount(
        requestCarryRef.current,
        requestsPerTick,
        1,
        Math.random(),
      );
      requestCarryRef.current = step.carry;
      if (step.increment > 0) {
        highWaterRequestsRef.current += step.increment;
        publish();
      }
    }, 800);

    const tpmInterval = setInterval(() => {
      const recent = recentTokenIncrements.current;
      if (recent.length > 0) {
        setLiveTpm({ base: baseTpm, value: deriveLiveTpm(recent) });
      }
    }, 1000);

    return () => {
      active = false;
      clearInterval(tokenInterval);
      clearInterval(requestInterval);
      clearInterval(tpmInterval);
    };
  }, [baseTokens, baseRequests, baseTpm]);

  const tokens = live ? liveHighWater(baseTokens, live.tokens) : baseTokens;
  const requests = live
    ? liveHighWater(baseRequests, live.requests)
    : baseRequests;
  const tpm = liveTpm?.base === baseTpm ? liveTpm.value : baseTpm;
  const tps = (tpm / 60).toFixed(1);

  return { tokens, requests, tpm, tps };
}
