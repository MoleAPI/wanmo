"use client";
import { RequestError } from "@/components/elements/content/request-error";
import { messageDisplayBlocks } from "@/lib/ai/chat/html-tags";

import { Waitlist } from "@/components/pages/auth/waitlist";
import { BackupReminder } from "@/components/pages/sidebar/chat/layout/backup-reminder";

import { FirstUseGuide } from "@/components/elements/onboarding/first-use-guide";

import { ToolApprovalCards } from "@/components/pages/sidebar/chat/agent/tool-approval-cards";
import { AgentToolsUnsupportedBanner } from "@/components/pages/sidebar/chat/agent/agent-toggle";
import type { ChatUIMessage, CssVars } from "@/lib/types";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { SectionBoundary } from "@/components/elements/feedback/section-boundary";
import { ConversationStats } from "@/components/pages/sidebar/chat/chat-elements";
import { GreetingPreview } from "@/components/pages/sidebar/chat/greeting-preview";
import { RequestLogButton } from "@/components/pages/sidebar/chat/request-log/request-log-button";
import {
  ComposerAddAttachment,
  ComposerAttachments,
  UserMessageAttachments,
} from "@/components/ui/assistant-ui/attachment";
import {
  Reasoning,
  ReasoningGroup,
} from "@/components/ui/assistant-ui/reasoning";
import { TaskCardRenderer } from "@/components/ui/assistant-ui/task-card";
import {
  objectedProvidersText,
  OwnPurposeObjectionWithdrawButton,
  parseObjectedProviders,
} from "@/components/elements/model/own-purpose-objection-withdraw";
import { TooltipIconButton } from "@/components/ui/assistant-ui/tooltip-icon-button";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  useDeleteMessageMutation,
  useEditMessageMutation,
  useSetActiveBranchMutation,
} from "@/hooks/ai/chat-hook";
import { useCustomProvidersQuery } from "@/hooks/ai/custom-providers-hook";
import { useVoiceSettingsQuery } from "@/hooks/ai/voice-hook";
import {
  pauseVoice,
  primeVoicePlayback,
  resumeVoice,
  stopVoice,
  voicePlaybackAtom,
} from "@/components/pages/sidebar/chat/rp/voice/speak";
import { speakMessage } from "@/components/pages/sidebar/chat/rp/voice/voice-run";
import { useForkConversationMutation } from "@/hooks/ai/rp/conversations";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import {
  useMessageMeta,
  useStreamFlag,
  useLorebookSpeaker,
  useSpeakingCharacter,
} from "@/hooks/ui/use-chat-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import {
  isCustomModelId,
  parseCustomModelId,
} from "@/lib/ai/chat/custom-provider-id";
import { partsToItems, type MessagePart } from "@/lib/ai/chat/messages";
import { ToolFallback } from "@/components/ui/assistant-ui/tool-fallback";
import {
  ActiveConfigBadge,
  ChatControls,
} from "@/components/pages/sidebar/chat/chat-elements";
import { trackEvent } from "@/lib/analytics";
import {
  restoreChatDraft,
  saveReloadDraft,
  takeReloadDraft,
} from "@/components/pages/sidebar/chat/chat-draft";
import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";
import {
  takeEarlySend,
  verificationScript,
  readEarlyDraft,
} from "@/components/pages/sidebar/chat/early-send";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import {
  TermsNotice,
  useTermsShown,
} from "@/components/pages/auth/terms-notice";
import { Input } from "@/components/ui/input";
import { useRoleImport } from "@/components/pages/sidebar/chat/role-import";
import {
  ChatLoginDialog,
  chatLoginRequiredAtom,
} from "@/components/pages/sidebar/chat/login-bar";
import { AgentModeNudge } from "@/components/pages/sidebar/chat/agent/agent-nudge";
import { AgentPlanHeader } from "@/components/pages/sidebar/chat/agent/plan-header";
import { WorkspaceStarterTiles } from "@/components/pages/sidebar/chat/agent/starter-tiles";
import { CHAT_TOOLS } from "@/components/pages/sidebar/chat/runtime/tools/registry";
import { DocumentFileCard } from "@/components/pages/sidebar/chat/runtime/tools/documents/document-card";
import { PythonOutputCard } from "@/components/pages/sidebar/chat/runtime/tools/python/output-card";
import { OWN_PURPOSE_OBJECTED } from "@/lib/api/own-purpose";
import { msg, NONE_VALUE, type TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";

import { extractErrorDetail, handleError, copyText } from "@/lib/utils/client";
import { formatUsdAmount } from "@/lib/utils/format/number";
import {
  chatAgentModeAtom,
  chatLoadoutAtom,
  chatModelAtom,
  chooseChatModelAtom,
  chatRunningAtom,
  chatStore,
  chatToolsAtom,
  chatWebSearchAtom,
  localPrivacyOpenAtom,
  convIdAtom,
  historyLoadedAtom,
  messageEditingAtom,
  reloadLiveThreadFromDb,
  replaceMessageParts,
} from "@/store/chat-store";
import { presetStore } from "@/lib/db/client/data/rp/rp";
import { acceptEmptiedLocalDb, retryLocalDbOpen } from "@/lib/db/client/client";
import { useMessageError } from "@assistant-ui/core/react";
import {
  ActionBarPrimitive,
  AuiIf,
  BranchPickerPrimitive,
  ComposerPrimitive,
  getExternalStoreMessages,
  MessagePrimitive,
  SuggestionPrimitive,
  ThreadPrimitive,
  unstable_useThreadMessageIds,
  useAui,
  useAuiState,
  type TextMessagePartProps,
  type ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import { useStorageBlocked } from "@/hooks/ai/use-storage-blocked";
import { useChatSettingsQuery } from "@/hooks/ai/rp/conversations";
import { updateLocalConversationSettings } from "@/lib/db/client/data/chat/chat";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { RpAvatar } from "@/components/pages/sidebar/chat/rp/shared/rp-list-parts";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useParams, useSearchParams } from "next/navigation";
import { useOpenStudio } from "@/components/pages/sidebar/chat/layout/chat-studio-split";
import { messageToStudio } from "@/components/pages/sidebar/chat/message-handoff";
import { useStudioHandoff, type StudioHandoff } from "@/lib/studio/handoff";
import { mediaStore } from "@/lib/db/client/data/media/media";
import { mediaBlobUrl } from "@/lib/db/client/data/media/blob-url";
import {
  createContext,
  type FC,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

function PlainMessageText() {
  const text = useAuiState((s) => (s.part.type === "text" ? s.part.text : ""));
  const fromUser = useAuiState((s) => s.message.role === "user");
  const visible = messageDisplayBlocks(text, fromUser).text;
  if (!visible || visible.includes("](data:")) return null;
  return (
    <pre className="aui-md font-sans wrap-anywhere whitespace-pre-wrap">
      {visible}
    </pre>
  );
}

const MarkdownText = dynamic<TextMessagePartProps>(
  () =>
    import("@/components/ui/assistant-ui/markdown-text").then(
      (m) => m.MarkdownText,
    ),
  { ssr: false, loading: PlainMessageText },
);

// One message whose markdown tree breaks a visitor must not unmount the
// whole thread: the boundary shows that message as plain text instead.
function GuardedMarkdownText(props: TextMessagePartProps) {
  return (
    <SectionBoundary
      source="chat.markdown"
      fallback={() => <PlainMessageText />}
    >
      <MarkdownText {...props} />
    </SectionBoundary>
  );
}

const AssistantEditContext = createContext<(() => void) | null>(null);

const THREAD_VARS: CssVars = {
  "--thread-max-width": "44rem",
  "--composer-radius": "0px",
  "--composer-padding": "10px",
};

const USER_SCROLL_EVENTS = ["wheel", "touchstart", "keydown"] as const;

export const Thread: FC = () => {
  const autoScrollStream = useStreamFlag("autoScrollStream");
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
  // The library's one jump on open fires before a long history has rendered,
  // and historyLoaded stays true across chat switches, so each opened chat
  // follows its own bottom until the rendered history stops growing.
  const params = useParams<{ convId?: string }>();
  const historyLoaded = useAtomValue(historyLoadedAtom);
  const threadId = useAuiState((s) => s.threadListItem?.id ?? "");
  const [settledFor, setSettledFor] = useState<string | null>(null);
  useEffect(() => {
    const el = viewportRef.current;
    if (!historyLoaded || !el || !threadId) return;
    // Polled rather than observed: the nodes present at load are the skeleton,
    // and the message list that replaces them is what grows.
    let lastHeight = -1;
    let stableSince = Date.now();
    const started = Date.now();
    const stop = () => {
      clearInterval(timer);
      for (const ev of USER_SCROLL_EVENTS) el.removeEventListener(ev, stop);
      setSettledFor(threadId);
    };
    for (const ev of USER_SCROLL_EVENTS)
      el.addEventListener(ev, stop, { passive: true });
    const timer = setInterval(() => {
      const now = Date.now();
      if (el.scrollHeight !== lastHeight) {
        lastHeight = el.scrollHeight;
        stableSince = now;
        el.scrollTop = el.scrollHeight;
      }
      if (now - stableSince > 1200 || now - started > 8000) stop();
    }, 100);
    return () => {
      clearInterval(timer);
      for (const ev of USER_SCROLL_EVENTS) el.removeEventListener(ev, stop);
    };
  }, [historyLoaded, threadId]);
  const settling = !!params.convId && settledFor !== threadId;
  // The viewport library re-applies a pending scroll-to-bottom on every resize,
  // ignoring autoScroll. With the setting off, a programmatic scroll during a
  // reply is dropped unless the user just touched the viewport; a synthetic
  // pointerdown is the library's own cancel path for the pending scroll.
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const runningRef = useRef(false);
  useEffect(() => {
    runningRef.current = isRunning;
    chatStore.set(chatRunningAtom, isRunning);
    if (!isRunning || autoScrollStream) return;
    viewportRef.current?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: false }),
    );
  }, [isRunning, autoScrollStream]);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const native = el.scrollTo.bind(el);
    let lastInput = 0;
    const markInput = (e: Event) => {
      if (e.isTrusted) lastInput = Date.now();
    };
    el.addEventListener("wheel", markInput, { passive: true });
    el.addEventListener("touchstart", markInput, { passive: true });
    el.addEventListener("pointerdown", markInput);
    el.addEventListener("keydown", markInput);
    el.scrollTo = (a?: ScrollToOptions | number, b?: number): void => {
      if (
        !autoScrollStream &&
        runningRef.current &&
        Date.now() - lastInput > 1000
      )
        return;
      if (typeof a === "number") native(a, b ?? 0);
      else native(a);
    };
    return () => {
      el.scrollTo = native;
      el.removeEventListener("wheel", markInput);
      el.removeEventListener("touchstart", markInput);
      el.removeEventListener("pointerdown", markInput);
      el.removeEventListener("keydown", markInput);
    };
  }, [autoScrollStream]);
  return (
    <ThreadPrimitive.Root
      className="aui-root aui-thread-root bg-background @container flex min-h-0 flex-1 flex-col"
      style={THREAD_VARS}
    >
      <BackupReminder />
      {/* autoScroll alone only gates the content-resize branch; the run-start
          jump is a separate default that still fired with the setting off, so
          the toggle looked broken. Both follow the preference now. */}
      <ThreadPrimitive.Viewport
        ref={(el: HTMLDivElement | null) => {
          viewportRef.current = el;
          setViewportEl(el);
        }}
        autoScroll={autoScrollStream || settling}
        scrollToBottomOnRunStart={autoScrollStream}
        className="aui-thread-viewport relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto scroll-smooth px-4"
      >
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <ThreadWelcomeGate />
        </AuiIf>

        <ThreadMessageWindow key={threadId} />
        <ToolApprovalCards />

        {/* sticky bottom-0 INSIDE the scroller (not fixed to the viewport):
            when the iOS keyboard pans the visual viewport, Safari scrolls the
            focused field's nearest scroll container, and a sticky footer rides
            up with that same pass - a viewport-anchored footer stays pinned to
            the full-height layout viewport and ends up under the keyboard.
            Every glitch-free reference client keeps the composer inside the
            scroller's coordinate space; it is also what assistant-ui's docs
            recommend for ViewportFooter. */}
        <ThreadPrimitive.ViewportFooter className="aui-thread-viewport-footer bg-background sticky bottom-0 z-10 mx-auto mt-auto flex w-full max-w-(--thread-max-width) flex-col gap-4 overflow-visible rounded-none pb-[max(--spacing(1),env(safe-area-inset-bottom))] md:pb-[max(--spacing(2.5),env(safe-area-inset-bottom))]">
          <ThreadScrollToBottom viewportEl={viewportEl} />
          <ChatLoginDialog />
          <Composer />
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
};

const ThreadMessage: FC = () => {
  const role = useAuiState((s) => s.message.role);
  const isEditing = useAuiState((s) => s.message.composer.isEditing);
  if (isEditing) return <EditComposer />;
  if (role === "user") return <UserMessage />;
  return <AssistantMessage />;
};

const MESSAGE_COMPONENTS = { Message: ThreadMessage };
const WINDOW_STEP = 50;

// Every mounted message re-checks its store subscriptions on each composer
// keystroke, so a thread of 1000 spent ~200ms per key with all of them in the
// DOM. Only the newest slice is mounted; reaching its top mounts the next.
const ThreadMessageWindow: FC = () => {
  const ids = unstable_useThreadMessageIds();
  const [shown, setShown] = useState(WINDOW_STEP);
  const start = Math.max(0, ids.length - shown);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const grow = useRef<{ el: HTMLElement; top: number; height: number } | null>(
    null,
  );
  useEffect(() => {
    const el = sentinelRef.current;
    const viewport = el?.closest<HTMLElement>(".aui-thread-viewport");
    if (!el || !viewport) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        grow.current = {
          el: viewport,
          top: viewport.scrollTop,
          height: viewport.scrollHeight,
        };
        setShown((n) => n + WINDOW_STEP);
      },
      // Mount the next slice a screen early so the top is never reached.
      { root: viewport, rootMargin: "800px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [start]);
  // Scroll anchoring holds the view over a prepend, except at scrollTop 0
  // (where every browser skips it) and on Safari (which has none). Without
  // this the top of a chat cascades through every slice in one go.
  useLayoutEffect(() => {
    const g = grow.current;
    if (!g) return;
    grow.current = null;
    if (g.el.scrollTop !== g.top) return;
    g.el.scrollTop = g.top + (g.el.scrollHeight - g.height);
  }, [shown]);
  return (
    <>
      {start > 0 && <div ref={sentinelRef} className="h-px shrink-0" />}
      {/* By id, not index: a message mounted for an index the thread no longer
          holds (a thread switch mid-render) threw "Entry not available in the
          store" and took the whole page down; an id that is gone renders null. */}
      {ids.slice(start).map((id) => (
        <ThreadPrimitive.Unstable_MessageById
          key={id}
          messageId={id}
          components={MESSAGE_COMPONENTS}
        />
      ))}
    </>
  );
};

// Distance under which the button hides. One line of text, so a reply that is
// mid-token does not make it flicker in and out while the user is already
// reading the bottom.
const AT_BOTTOM_PX = 48;
// A stream keeps growing scrollHeight, so a single scroll lands short. Re-aim
// until the height stops moving, and give up rather than fight a long run.
const JUMP_TIMEOUT_MS = 3000;

const ThreadScrollToBottom: FC<{ viewportEl: HTMLDivElement | null }> = (
  props,
) => {
  const t = useTranslations();
  // It floats directly above the composer, which is where the edit box opens,
  // so while editing it covers the line being typed.
  const isEditingMessage = useAtomValue(messageEditingAtom);
  const viewport = props.viewportEl;
  const [far, setFar] = useState(false);

  useEffect(() => {
    if (!viewport) return;
    const read = () =>
      setFar(
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >
          AT_BOTTOM_PX,
      );
    read();
    viewport.addEventListener("scroll", read, { passive: true });
    // The distance also changes when content grows under a still viewport.
    // Messages are the viewport's direct children and come and go, so new
    // children are observed as they mount.
    const observer = new ResizeObserver(read);
    observer.observe(viewport);
    const watchChildren = () => {
      for (const child of viewport.children) observer.observe(child);
    };
    watchChildren();
    const mutations = new MutationObserver(watchChildren);
    mutations.observe(viewport, { childList: true });
    return () => {
      viewport.removeEventListener("scroll", read);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [viewport]);

  // The library's own ScrollToBottom animates through the viewport's
  // scroll-smooth and goes through our streaming scroll block, so on a phone it
  // crept down a little per tap. This writes scrollTop directly, which neither
  // the block nor CSS smooth scrolling can intercept.
  const jump = () => {
    const el = document.querySelector<HTMLDivElement>(".aui-thread-viewport");
    if (!el) return;
    const started = Date.now();
    // The viewport sets scroll-behavior: smooth, which animates scrollTop
    // WRITES as well, so re-aiming each frame restarts the animation and the
    // view only creeps down. Land instantly instead, then restore the class.
    const previousBehavior = el.style.scrollBehavior;
    el.style.scrollBehavior = "auto";
    // Any touch or wheel means the user took over; chasing the bottom past
    // that would fight them for as long as the loop runs.
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    el.addEventListener("wheel", cancel, { passive: true, once: true });
    el.addEventListener("touchstart", cancel, { passive: true, once: true });
    const step = () => {
      const target = el.scrollHeight - el.clientHeight;
      if (Math.abs(el.scrollTop - target) > 1) el.scrollTop = target;
      if (!cancelled && Date.now() - started < JUMP_TIMEOUT_MS) {
        requestAnimationFrame(step);
        return;
      }
      el.style.scrollBehavior = previousBehavior;
      el.removeEventListener("wheel", cancel);
      el.removeEventListener("touchstart", cancel);
    };
    step();
  };

  if (isEditingMessage || !far) return null;
  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.SCROLL_TO_BOTTOM")}
      variant="outline"
      onClick={jump}
      className="aui-thread-scroll-to-bottom dark:border-border dark:bg-background dark:hover:bg-accent absolute -top-12 z-10 self-center rounded-none p-4"
    >
      <Icon name="arrow-down" />
    </TooltipIconButton>
  );
};

const ThreadWelcomeGate: FC = () => {
  const params = useParams<{ convId?: string }>();
  const hydrated = useHydrated();
  const isLoading = useAuiState((s) => s.thread.isLoading);
  const historyLoaded = useAtomValue(historyLoadedAtom);
  const expectHistory = !!params.convId && !historyLoaded;
  // The server evaluates thread.isEmpty false, so the AuiIf slot SSRs empty; rendering the welcome
  // during the hydration pass mismatches that HTML (React #418). Match the server first, then show.
  if (!hydrated) return null;
  if (isLoading || expectHistory) return <ThreadHistorySkeleton />;
  return <ThreadWelcome />;
};

const ThreadHistorySkeleton: FC = () => {
  return (
    <div className="mx-auto my-8 flex w-full max-w-(--thread-max-width) grow flex-col gap-6">
      <Skeleton className="h-16 w-2/5 self-end rounded-none" />
      <Skeleton className="h-28 w-4/5 rounded-none" />
      <Skeleton className="h-16 w-1/3 self-end rounded-none" />
      <Skeleton className="h-36 w-4/5 rounded-none" />
    </div>
  );
};

const ThreadWelcome: FC = () => {
  const catalog = usePricingCatalogQuery();
  const t = useTranslations();
  const agent = useAtomValue(chatAgentModeAtom).on;
  if (catalog.data?.models.length === 0) {
    return (
      <div className="my-auto space-y-4 px-4 text-center">
        <p>{t("AUTH.WAITLIST.MODELS")}</p>
        <Waitlist source="chat" />
      </div>
    );
  }
  return (
    <div className="aui-thread-welcome-root mx-auto my-auto flex w-full max-w-(--thread-max-width) grow flex-col pt-6">
      <div className="aui-thread-welcome-center flex w-full grow flex-col items-center justify-center">
        <div className="flex w-full flex-col items-center gap-4">
          <div className="bg-muted flex h-16 w-16 items-center justify-center rounded-none">
            <Icon
              name={agent ? "wrench" : "message-circle"}
              className="text-muted-foreground h-8 w-8"
            />
          </div>
          <div className="text-center">
            <h1 className="text-foreground text-lg font-semibold">
              {t(agent ? "CHAT.LIBRARY.AGENT_TITLE" : "CHAT.EMPTY_TITLE")}
            </h1>
          </div>
          <StorageBlockedNotice />
          <WorkspaceStarterTiles />
          <FirstUseGuide surfaceId="chat" manual />
          {!agent && <GreetingPreview />}
          {env.discordUrl && (
            <a
              href={env.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Icon name="brand-discord" className="h-3.5 w-3.5" />
              {t("CHAT.DISCORD_CTA")}
            </a>
          )}
        </div>
      </div>
      <ThreadSuggestions />
    </div>
  );
};

const ThreadSuggestions: FC = () => {
  return (
    <div className="aui-thread-welcome-suggestions grid w-full gap-2 pb-4 @md:grid-cols-2">
      <ThreadPrimitive.Suggestions>
        {() => <ThreadSuggestionItem />}
      </ThreadPrimitive.Suggestions>
    </div>
  );
};

const ThreadSuggestionItem: FC = () => {
  const auth = useAuthQuery();
  return (
    <div className="aui-thread-welcome-suggestion-display fade-in slide-in-from-bottom-2 animate-in fill-mode-both duration-200 nth-[n+3]:hidden @md:nth-[n+3]:block">
      <SuggestionPrimitive.Trigger send={!!auth.data} asChild>
        <Button
          variant="ghost"
          className="aui-thread-welcome-suggestion bg-background hover:bg-muted h-auto w-full flex-wrap items-start justify-start gap-1 rounded-none border px-4 py-3 text-left text-sm transition-colors @md:flex-col"
        >
          <SuggestionPrimitive.Title className="aui-thread-welcome-suggestion-text-1 font-medium" />
          <SuggestionPrimitive.Description className="aui-thread-welcome-suggestion-text-2 text-muted-foreground empty:hidden" />
        </Button>
      </SuggestionPrimitive.Trigger>
    </div>
  );
};

// The draft lives on the conversation row, so a reload, a crash or a closed
// tab hands it back. The stored copy is restored only into an empty composer
// and only once per conversation, so clearing the input by hand stays cleared.
function useComposerDraft(
  convId: string | null,
  userId: number | undefined,
  loading: boolean,
) {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const [early, setEarly] = useState("");
  useMarkDirtyForm(!!text || !!early);
  const settingsQuery = useChatSettingsQuery(convId ?? undefined);
  const loaded = settingsQuery.data !== undefined;
  const stored = settingsQuery.data?.draft ?? null;
  const query = useSearchParams();
  const incoming = useStudioHandoff("chat", query.get("handoff"));
  const received = useRef<StudioHandoff | null>(null);
  const restoredFor = useRef<string | null>(null);
  const lastSaved = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    // Capture typing from the server-rendered field before React controls it.
    if (input.current?.value) setEarly(input.current.value);
  }, []);
  useEffect(() => {
    if (
      loading ||
      userId === undefined ||
      (convId && !loaded && !settingsQuery.isError)
    )
      return;
    if (convId && restoredFor.current === convId) return;
    const restore = () => {
      restoredFor.current = convId;
      lastSaved.current = stored;
      let draft = stored;
      try {
        draft = takeReloadDraft(sessionStorage, userId, convId) ?? stored;
      } catch {
        /* Tab storage is optional. */
      }
      const composer = aui.composer();
      const value =
        early || (!convId && readEarlyDraft(document, userId)) || draft;
      if (value && !composer.getState().text) composer.setText(value);
      if (early) setEarly("");
    };
    if (convId) return restore();
    // The new thread claims its composer in effects, before the next frame.
    const frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [
    aui,
    convId,
    loaded,
    stored,
    userId,
    settingsQuery.isError,
    loading,
    early,
  ]);
  useEffect(() => {
    if (userId === undefined || (convId && !loaded)) return;
    const snapshot = () => {
      try {
        if (loading && !input.current?.value) return;
        saveReloadDraft(
          sessionStorage,
          userId,
          convId,
          input.current?.value ?? aui.composer().getState().text,
        );
      } catch {
        /* Keep the conversation's persisted copy. */
      }
    };
    window.addEventListener("pagehide", snapshot);
    return () => window.removeEventListener("pagehide", snapshot);
  }, [aui, convId, loaded, userId, loading]);
  useEffect(() => {
    if (
      !incoming ||
      received.current === incoming ||
      (incoming.sourceConvId && incoming.sourceConvId !== convId) ||
      (convId && !loaded && !settingsQuery.isError)
    )
      return;
    received.current = incoming;
    const composer = aui.composer();
    const assets = incoming.assets ?? [];
    const links = assets.filter((asset) => !/^(data|blob):/.test(asset.url));
    const citation = [incoming.prompt, ...links.map((asset) => asset.url)]
      .filter(Boolean)
      .join("\n");
    if (citation)
      composer.setText(
        [composer.getState().text, citation].filter(Boolean).join("\n\n"),
      );
    // A local blob URL expires after reload. Attach the original file, without fetching remote links.
    for (const asset of assets.filter((asset) =>
      /^(data|blob):/.test(asset.url),
    )) {
      void fetch(asset.url)
        .then((r) => r.blob())
        .then((blob) => {
          const ext = asset.mime.split("/")[1];
          return composer.addAttachment(
            new File([blob], "studio." + ext, { type: asset.mime }),
          );
        })
        .catch((e) => handleError(e));
    }
    if (query.has("handoff")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("handoff");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [aui, convId, incoming, loaded, query, settingsQuery.isError]);
  useEffect(() => {
    if (!convId || restoredFor.current !== convId) return;
    const next = text || null;
    if (next === lastSaved.current) return;
    const timer = setTimeout(() => {
      lastSaved.current = next;
      // An unsaved keystroke is not worth an error report: the local DB rejects
      // this write while a pool handover is in flight, and as a bare void it
      // became an unhandled rejection. Clearing lastSaved lets the next
      // keystroke retry the save instead of assuming it landed.
      updateLocalConversationSettings({ convId, draft: next }).catch(() => {
        if (lastSaved.current === next) lastSaved.current = null;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [convId, text]);
  return { input, early, setEarly, text };
}

const Composer: FC = () => {
  const t = useTranslations();
  const isMobile = useIsMobile();
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const aui = useAui();
  const auth = useAuthQuery();
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  const agent = useAtomValue(chatAgentModeAtom);
  const hydrated = useHydrated();
  const threadLoading = useAuiState((state) => state.thread.isLoading);
  const catalog = usePricingCatalogQuery();
  const params = useParams<{ convId?: string }>();
  const loading = !hydrated || threadLoading;
  const { input, early, setEarly, text } = useComposerDraft(
    convId ?? null,
    auth.isPending ||
      auth.isError ||
      (params.convId && params.convId !== convId)
      ? undefined
      : (auth.data?.id ?? 0),
    loading,
  );
  useEffect(() => {
    if (
      !hydrated ||
      threadLoading ||
      auth.isPending ||
      catalog.isPending ||
      (params.convId && params.convId !== convId)
    )
      return;
    // The runtime claims its composer in effects, before the next frame.
    const frame = requestAnimationFrame(() => {
      try {
        restoreChatDraft(sessionStorage, aui.composer(), {
          loggedIn: !!auth.data,
          userId: auth.data?.id,
          convId: convId ?? null,
          send: (model) => {
            if (model && model !== chatStore.get(chatModelAtom))
              chatStore.set(chooseChatModelAtom, model);
            aui.composer().send();
            trackEvent("chat_login_sent", {});
          },
        });
      } catch {
        /* Keep the stored draft when storage or the runtime is unavailable. */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [
    aui,
    hydrated,
    threadLoading,
    convId,
    params.convId,
    auth.isPending,
    auth.data,
    catalog.isPending,
  ]);
  const setPrivacyOpen = useSetAtom(localPrivacyOpenAtom);
  const model = useAtomValue(chatModelAtom);
  const status = useStatusQuery();
  const notice = status.data?.register_enabled === false ? "login" : "register";
  const terms = useTermsShown(notice);
  const verifyKey =
    status.data?.email_link_login && status.data.turnstile_check && !auth.data
      ? status.data.turnstile_site_key
      : undefined;
  const newChat = !params.convId && !convId;
  const booting = newChat && (loading || (!!early && !text));
  const userId = auth.data?.id ?? 0;
  useEffect(() => {
    if (!newChat || !verifyKey) return;
    const form = document.querySelector("#chat-start form[data-terms]");
    document.dispatchEvent(new Event("chat-verify"));
    return () => {
      form?.dispatchEvent(new Event("chat-dispose"));
    };
  }, [newChat, verifyKey]);
  useEffect(() => {
    if (loading || !newChat || auth.isPending || catalog.isPending || !text)
      return;
    const resume = () => {
      const intent = takeEarlySend(document, userId, model, text);
      if (!intent || auth.isError || catalog.isError) return;
      if (userId) {
        // Reuse the real button's permissions, including its disabled state.
        input.current?.form
          ?.querySelector<HTMLButtonElement>(".aui-composer-send:enabled")
          ?.click();
      } else {
        requireLogin({
          text,
          model,
          convId: null,
          expires: Date.now() + 10 * 60_000,
          ...intent,
        });
      }
    };
    resume();
    document.addEventListener("chat-email-ready", resume);
    return () => document.removeEventListener("chat-email-ready", resume);
  }, [
    loading,
    newChat,
    text,
    userId,
    model,
    input,
    auth.isPending,
    auth.isError,
    catalog.isPending,
    catalog.isError,
    requireLogin,
  ]);
  const blockGuest = (event: {
    preventDefault(): void;
    stopPropagation(): void;
  }) => {
    if (!loading && auth.data) return;
    event.preventDefault();
    event.stopPropagation();
    if (loading) return;
    const text = aui.composer().getState().text;
    if (!text.trim()) return;
    requireLogin({
      text,
      model: chatStore.get(chatModelAtom),
      convId: convId ?? null,
      expires: Date.now() + 10 * 60_000,
    });
  };
  return (
    <>
      {newChat && (
        <dialog
          id="chat-start"
          suppressHydrationWarning
          aria-label={t(
            userId ? "CHAT.ACTION.SEND" : "AUTH.EMAIL_LINK.CONTINUE",
          )}
          className="group/start bg-background text-foreground fixed inset-0 m-auto w-[calc(100%-1rem)] max-w-md rounded-2xl border p-3 shadow-xl backdrop:bg-black/50 sm:p-7"
        >
          {verifyKey && (
            <script
              id="cf-turnstile-script"
              src={verificationScript}
              async
              fetchPriority="high"
            />
          )}
          <div className="grid min-w-0 gap-4 text-center">
            <p className="text-xl font-semibold">
              {t(userId ? "CHAT.ACTION.SEND" : "AUTH.EMAIL_LINK.CONTINUE")}
            </p>
            {!userId && status.data?.email_link_login && (
              <form
                data-terms={verifyKey ? JSON.stringify(terms) : undefined}
                method="dialog"
                className="grid gap-4 group-data-[step=code]/start:hidden"
              >
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  aria-label={t("AUTH.FORM.EMAIL")}
                  placeholder={t("AUTH.FORM.EMAIL_PLACEHOLDER")}
                  className="h-11"
                />
                {verifyKey && (
                  <div className="hidden gap-3 group-data-[step=verify]/start:grid">
                    <div
                      data-sitekey={verifyKey}
                      className="h-0 group-data-[interactive]/start:h-auto"
                      suppressHydrationWarning
                      dangerouslySetInnerHTML={{ __html: "" }}
                    />
                    <p
                      role="alert"
                      className="text-destructive hidden text-sm group-data-[expired]/start:block"
                    >
                      {t("AUTH.VERIFICATION.FAILED")}
                    </p>
                    {notice === "register" && (
                      <p className="text-muted-foreground text-sm">
                        {t("CHAT.NEW_EMAIL_ACCOUNT")}
                      </p>
                    )}
                    <button
                      type="submit"
                      suppressHydrationWarning
                      className={cn(buttonVariants(), "h-11")}
                    >
                      <span className="group-data-[queued]/start:hidden">
                        {t("AUTH.VERIFICATION.SEND_CODE")}
                      </span>
                      <span
                        role="status"
                        className="hidden group-data-[queued]/start:inline"
                      >
                        {t("CHAT.CODE_PENDING")}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-retry
                      className="hidden text-sm underline group-data-[interactive]/start:hidden group-data-[slow]/start:block"
                    >
                      {t("MAIN.ACTIONS.TRY_AGAIN")}
                    </button>
                    <TermsNotice variant={notice} />
                    <button
                      type="button"
                      data-other
                      className="text-sm underline"
                    >
                      {t("AUTH.EMAIL_LINK.PASSWORD")}
                    </button>
                  </div>
                )}
              </form>
            )}
            {verifyKey && (
              <div className="hidden gap-3 group-data-[step=code]/start:grid">
                <p className="text-muted-foreground text-sm">
                  {t("AUTH.EMAIL_LINK.HINT")}
                </p>
                <Input
                  data-code
                  aria-label={t("AUTH.FORM.VERIFICATION_CODE")}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                />
              </div>
            )}
            <p
              role="status"
              className="text-muted-foreground flex items-center justify-center gap-2 text-sm group-data-[step=verify]/start:hidden"
            >
              <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
              {t(
                userId
                  ? "CHAT.TASK.STATUS_QUEUED"
                  : "SETTINGS.SECURITY.VERIFY.LOADING",
              )}
            </p>
            <form method="dialog">
              <Button type="submit" variant="outline">
                {t("COMMON.CANCEL")}
              </Button>
            </form>
          </div>
        </dialog>
      )}
      <ComposerPrimitive.Root
        data-early-chat={booting ? userId : undefined}
        data-guest-chat={newChat && verifyKey && !booting ? "" : undefined}
        data-early-model={
          booting || (newChat && verifyKey) ? (model ?? undefined) : undefined
        }
        data-tour="chat-composer"
        className="aui-composer-root relative flex w-full flex-col"
        onSubmit={blockGuest}
        onClickCapture={(event) => {
          if ((event.target as Element).closest(".aui-composer-send"))
            blockGuest(event);
        }}
        onKeyDownCapture={(event) => {
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            !isMobile
          )
            blockGuest(event);
        }}
      >
        <ActiveConfigBadge />
        <ConversationStats convId={convId ?? undefined} />
        <AgentToolsUnsupportedBanner />
        <ComposerPrimitive.AttachmentDropzone asChild>
          <div
            data-slot="composer-shell"
            className="bg-composer focus-within:border-ring/75 focus-within:ring-ring/20 data-[dragging=true]:border-ring data-[dragging=true]:bg-accent/50 flex w-full flex-col gap-2 rounded-none border p-(--composer-padding) transition-shadow focus-within:ring-2 data-[dragging=true]:border-dashed"
          >
            <ComposerAttachments />
            <ComposerPrimitive.Input
              ref={input}
              name={loading ? undefined : "input"}
              disabled={loading && !!params.convId}
              aria-busy={loading}
              {...(loading && !convId
                ? {
                    value: early,
                    onChange: (
                      event: React.ChangeEvent<HTMLTextAreaElement>,
                    ) => {
                      event.preventDefault();
                      setEarly(event.target.value);
                    },
                  }
                : {})}
              placeholder={t(
                agent.on
                  ? "CHAT.AGENT.INPUT_PLACEHOLDER"
                  : "CHAT.INPUT_PLACEHOLDER",
              )}
              // maxRows bounds react-textarea-autosize's INLINE height. A CSS-only
              // max-height (max-h-32) left the lib believing the textarea was as
              // tall as the full content, which desynced iOS Safari caret
              // hit-testing (tap mid-text, caret shown there but typing inserted
              // at the end). overflow-y-auto scrolls within the bound.
              className="aui-composer-input placeholder:text-muted-foreground min-h-14 w-full resize-none overflow-y-auto bg-transparent px-1.75 py-1 text-base outline-none sm:text-sm"
              rows={2}
              minRows={2}
              maxRows={8}
              autoFocus
              aria-label={t("CHAT.MESSAGE_INPUT")}
              submitMode={isMobile || loading ? "none" : "enter"}
            />
            <ComposerAction booting={booting} guest={!auth.data && newChat} />
          </div>
        </ComposerPrimitive.AttachmentDropzone>
        <button
          type="button"
          onClick={() => setPrivacyOpen(true)}
          className="text-muted-foreground mt-2 text-center text-xs hover:underline"
        >
          {t("CHAT.LOCAL_ONLY_NOTICE")}
        </button>
        <AgentModeNudge />
      </ComposerPrimitive.Root>
    </>
  );
};

const ComposerWebSearchToggle: FC = () => {
  const t = useTranslations();
  const hydrated = useHydrated();
  const authQuery = useAuthQuery();
  const [webSearch, setWebSearch] = useAtom(chatWebSearchAtom);
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  if (!hydrated) return null;
  return (
    <TooltipIconButton
      tooltip={webSearch ? t("CHAT.WEB_SEARCH.ON") : t("CHAT.WEB_SEARCH.OFF")}
      variant={webSearch ? "default" : "ghost"}
      className="aui-composer-web-search h-8 w-8 rounded-none transition-colors md:w-auto md:px-2"
      onClick={() => {
        if (!authQuery.data) return requireLogin(true);
        setWebSearch(!webSearch);
      }}
    >
      {webSearch ? (
        <Icon name="globe" className="size-4" />
      ) : (
        <Icon name="globe-lock" className="size-4" />
      )}
      <span className="hidden md:inline">{t("CHAT.LIBRARY.WEB")}</span>
    </TooltipIconButton>
  );
};

const ComposerToolsMenu: FC = () => {
  const t = useTranslations();
  const hydrated = useHydrated();
  const authQuery = useAuthQuery();
  const [enabled, setEnabled] = useAtom(chatToolsAtom);
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  if (!hydrated) return null;
  const active = CHAT_TOOLS.filter((c) => enabled.includes(c.name)).length;
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open && !authQuery.data) requireLogin(true);
      }}
      open={authQuery.data ? undefined : false}
    >
      <DropdownMenuTrigger
        render={
          <Button
            variant={active > 0 ? "default" : "ghost"}
            size="icon"
            aria-label={t("CHAT.TOOLS.MENU")}
            className="aui-composer-tools relative h-8 w-8 rounded-none transition-colors md:w-auto md:px-2"
          />
        }
      >
        <Icon name="wrench" className="size-4" />
        <span className="hidden md:inline">{t("CHAT.LIBRARY.TOOLS")}</span>
        {active > 0 && (
          <span className="bg-primary text-primary-foreground absolute -top-1 -right-1 px-1 text-xs">
            {active}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {CHAT_TOOLS.map((tool) => (
          <DropdownMenuCheckboxItem
            key={tool.name}
            checked={enabled.includes(tool.name)}
            closeOnClick={false}
            onCheckedChange={(on) =>
              setEnabled(
                on
                  ? [...enabled, tool.name]
                  : enabled.filter((n) => n !== tool.name),
              )
            }
          >
            <span className="flex flex-col">
              <span>{t(tool.titleKey)}</span>
              <span className="text-muted-foreground text-xs">
                {t(tool.hintKey)}
              </span>
            </span>
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const ComposerContinueButton: FC = () => {
  const t = useTranslations();
  const threadRuntime = useAui().thread;
  const hasMessages = useAuiState((s) => s.thread.messages.length > 0);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  if (!hasMessages || isRunning) return null;
  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.CONTINUE_SCENE")}
      variant="ghost"
      className="aui-composer-continue size-8 rounded-none"
      onClick={async () => {
        const presetId = chatStore.get(chatLoadoutAtom).presetId;
        const custom = presetId
          ? await presetStore
              .get(presetId)
              .then((p) => p?.continuePrompt?.trim())
              .catch(() => null)
          : null;
        threadRuntime.append(custom || CONTINUE_PROMPT);
      }}
    >
      <Icon name="chevrons-right" className="size-4" />
    </TooltipIconButton>
  );
};

// A browser that refuses storage cannot keep a single message, and every action
// fails with a generic error that reads like our bug. Name the real cause.
const StorageBlockedNotice: FC = () => {
  const t = useTranslations();
  const qc = useQueryClient();
  const kind = useStorageBlocked();
  if (!kind) return null;
  const retry = () => {
    retryLocalDbOpen();
    void qc.invalidateQueries();
  };
  const acceptEmpty = () => {
    acceptEmptiedLocalDb();
    void qc.invalidateQueries();
  };
  return (
    <div className="border-destructive/40 bg-destructive/10 text-foreground flex max-w-md flex-col gap-2 rounded-none border px-3 py-2 text-xs">
      <div className="flex items-start gap-2">
        <Icon
          name="triangle-alert"
          className="text-destructive mt-0.5 size-3.5 shrink-0"
        />
        <span>
          {t(
            kind === "held"
              ? "CHAT.DB_HELD"
              : kind === "emptied"
                ? "CHAT.DB_EMPTIED"
                : "CHAT.STORAGE_BLOCKED",
          )}
        </span>
      </div>
      {kind !== "blocked" && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void import("@/lib/db/client/data/diagnostics/db-export").then(
                (m) => m.downloadRawLocalDb(),
              )
            }
          >
            {t("CHAT.DB_HELD_DOWNLOAD")}
          </Button>
          <Button variant="outline" size="sm" onClick={retry}>
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </Button>
          {/* Opening writes over the slot, so the download comes first. */}
          {kind === "emptied" && (
            <Button variant="outline" size="sm" onClick={acceptEmpty}>
              {t("CHAT.DB_EMPTIED_CONTINUE")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

const CONTINUE_PROMPT = "(OOC: Continue.)";

const ComposerAction: FC<{ booting: boolean; guest: boolean }> = ({
  booting,
  guest,
}) => {
  const importer = useRoleImport();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const t = useTranslations();
  const threadRuntime = useAui().thread;
  const composerEmpty = useAuiState((s) => s.composer.text.trim().length === 0);
  const lastIsUser = useAuiState(
    (s) => s.thread.messages.at(-1)?.role === "user",
  );
  const emptySend = composerEmpty && lastIsUser;
  const runFromTip = () => {
    const tip = threadRuntime.getState().messages.at(-1);
    if (tip) threadRuntime.startRun({ parentId: tip.id });
  };
  const sendButton = (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.SEND")}
      side="bottom"
      variant="default"
      className="aui-composer-send size-8 rounded-none"
      {...(guest && !booting ? { disabled: composerEmpty } : {})}
      aria-label={t("CHAT.ACTION.SEND")}
      onClick={emptySend ? runFromTip : undefined}
    >
      <Icon name="arrow-up" className="aui-composer-send-icon size-4" />
    </TooltipIconButton>
  );
  return (
    <div className="aui-composer-action-wrapper relative flex flex-wrap items-center justify-between gap-2">
      <div className="text-primary flex items-center">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 rounded-none"
                aria-label={t("COMMON.OPEN_MENU")}
              />
            }
          >
            <Icon name="plus" className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            {(["IMAGE", "PDF", "WORD", "TABLE", "TEXT"] as const).map(
              (category) => (
                <ComposerAddAttachment
                  key={category}
                  menuItem
                  category={category}
                />
              ),
            )}
            {!agent && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={importer.pick}>
                  <Icon name="upload" className="size-4" />
                  {t("CHAT.WELCOME.IMPORT")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <ComposerWebSearchToggle />
        <ComposerToolsMenu />
        <ComposerContinueButton />
      </div>
      <div className="ml-auto flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <ChatControls />
        <AuiIf condition={(s) => !s.thread.isRunning}>
          {emptySend || booting || guest ? (
            sendButton
          ) : (
            <ComposerPrimitive.Send asChild>
              {sendButton}
            </ComposerPrimitive.Send>
          )}
        </AuiIf>
        <AuiIf condition={(s) => s.thread.isRunning}>
          <ComposerPrimitive.Cancel asChild>
            <Button
              type="button"
              variant="default"
              size="icon"
              className="aui-composer-cancel size-8 rounded-none"
              aria-label={t("CHAT.ACTION.STOP")}
            >
              <Icon
                name="square"
                className="aui-composer-cancel-icon size-3 fill-current"
              />
            </Button>
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </div>
    </div>
  );
};

type StreamErrorDetail = {
  message: string;
  status?: number | null;
  code?: string | null;
  param?: string | null;
  requestId?: string | null;
};

// The live error arrives as streamErrorText's JSON envelope; parsed back so the
// live card matches the persisted one. Plain strings fall back to the message.
function parseStreamErrorEnvelope(raw: string): StreamErrorDetail {
  if (raw.startsWith("{")) {
    try {
      const parsed: Record<string, unknown> = JSON.parse(raw);
      const m = parsed.message;
      if (typeof m === "string") {
        return {
          message: m,
          status: typeof parsed.status === "number" ? parsed.status : null,
          code: typeof parsed.code === "string" ? parsed.code : null,
          param: typeof parsed.param === "string" ? parsed.param : null,
          requestId:
            typeof parsed.requestId === "string" ? parsed.requestId : null,
        };
      }
    } catch {}
  }
  return { message: raw };
}

// The guest check in the BFF throws the bare key, without the gateway code.
function isObjection(code: string | null | undefined, message: string) {
  return (
    code === OWN_PURPOSE_OBJECTED ||
    message === msg("OWN_PURPOSE.OBJECTED_ERROR")
  );
}

const ErrorCard: FC<{
  message: string;
  model?: string;
  code?: string | null;
  param?: string | null;
  status?: number | null;
  requestId?: string | null;
  objection?: boolean;
}> = (props) => {
  const t = useTranslations();
  const locale = useLocale();
  const blocking = props.objection ? parseObjectedProviders(props.param) : [];
  const message = !props.objection
    ? props.message
    : blocking.length > 0
      ? t("OWN_PURPOSE.OBJECTED_ERROR_PROVIDERS", {
          providers: objectedProvidersText(blocking, locale),
        })
      : t("OWN_PURPOSE.OBJECTED_ERROR");
  const displayModel =
    props.model && isCustomModelId(props.model)
      ? (parseCustomModelId(props.model)?.modelKey ?? props.model)
      : props.model;
  const errorText = [
    props.model ? `model: ${props.model}` : null,
    props.status ? `status: ${props.status}` : null,
    props.code ? `code: ${props.code}` : null,
    props.requestId ? `request id: ${props.requestId}` : null,
    `message: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <div
      role="alert"
      className="aui-message-error-root border-destructive bg-destructive/10 text-destructive dark:bg-destructive/5 mt-2 max-w-full min-w-0 rounded-none border p-3 text-sm [overflow-wrap:anywhere] dark:text-red-200"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="aui-message-error-message min-w-0">
          {displayModel && <strong>{displayModel}</strong>}
          {props.objection ? (
            message
          ) : (
            <RequestError surface="chat" {...props} />
          )}
        </div>
        <TooltipIconButton
          tooltip={t("CHAT.ACTION.COPY")}
          className="-mt-1 -mr-1 h-6 w-6 shrink-0"
          onClick={() => {
            void copyText(t, errorText, t("CHAT.SUCCESS.ERROR_COPIED"));
          }}
        >
          <Icon name="copy" className="h-3.5 w-3.5" />
        </TooltipIconButton>
      </div>
      {!props.objection && (
        <ActionBarPrimitive.Reload asChild>
          <Button size="sm" variant="outline" className="mt-2">
            <Icon name="refresh-cw" />
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </Button>
        </ActionBarPrimitive.Reload>
      )}
      {props.objection && (
        <OwnPurposeObjectionWithdrawButton className="mt-2" />
      )}
    </div>
  );
};

const ChatToolCard: ToolCallMessagePartComponent = (props) => {
  const t = useTranslations();
  const tool = CHAT_TOOLS.find((c) => c.name === props.toolName);
  return (
    <>
      <ToolFallback
        {...props}
        toolName={tool ? t(tool.titleKey) : props.toolName}
      />
      {props.toolName === "create_document" && (
        <DocumentFileCard result={props.result} />
      )}
      {props.toolName === "run_python" && (
        <PythonOutputCard result={props.result} />
      )}
    </>
  );
};

const PersistedErrorPart: FC<{
  data?: {
    message?: string;
    model?: string;
    code?: string;
    param?: string;
    status?: number;
    requestId?: string;
  };
}> = (props) => {
  const data = props.data ?? {};
  if (!data.message) return null;
  return (
    <ErrorCard
      message={data.message}
      model={data.model}
      code={data.code}
      param={data.param}
      status={data.status}
      requestId={data.requestId}
      objection={isObjection(data.code, data.message)}
    />
  );
};

const MessageErrorBody: FC = () => {
  const error = useMessageError();
  const t = useTranslations();
  if (error === undefined) return null;
  const detail =
    typeof error === "string"
      ? parseStreamErrorEnvelope(error)
      : extractErrorDetail(error);
  const key = detail.message as TranslationKey;
  const message = t.has(key) ? t(key) : detail.message;
  return (
    <ErrorCard
      message={message}
      code={detail.code}
      param={detail.param}
      status={detail.status}
      requestId={detail.requestId}
      objection={isObjection(detail.code, detail.message)}
    />
  );
};

const MessageError: FC = () => {
  return (
    <MessagePrimitive.Error>
      <MessageErrorBody />
    </MessagePrimitive.Error>
  );
};

// The timer writes to the DOM directly: a state update every 50ms re-rendered the
// thread 20 times a second and tripped React's update depth limit on Android.
const StreamingIndicator: FC = () => {
  const isStreaming = useAuiState(
    (s) => s.message.status?.type === "running" && s.message.parts.length === 0,
  );
  const timerRef = useRef<HTMLSpanElement>(null);
  const activeModel = useAtomValue(chatModelAtom);
  const pricing = usePricingCatalogQuery();
  const modelType = pricing.data?.models.find(
    (m) => m.model_name === activeModel,
  )?.type;
  const gradientWindow =
    modelType === "image" ? 120 : modelType === "video" ? 300 : 60;

  useEffect(() => {
    if (!isStreaming) return;
    const start = Date.now();
    const tick = () => {
      const el = timerRef.current;
      if (!el) return;
      const elapsed = Date.now() - start;
      const seconds = elapsed / 1000;
      const t = Math.min(seconds / gradientWindow, 1);
      el.textContent =
        elapsed < 1000 ? `${elapsed}ms` : `${seconds.toFixed(1)}s`;
      el.style.color = `rgb(${Math.round(140 + t * 115)}, ${Math.round(140 - t * 100)}, ${Math.round(140 - t * 110)})`;
    };
    tick();
    const id = setInterval(tick, 50);
    return () => clearInterval(id);
  }, [isStreaming, gradientWindow]);

  if (!isStreaming) return null;

  return (
    <div className="flex items-center gap-2.5 px-1 py-2">
      <div className="flex items-center gap-1.5">
        <span className="bg-muted-foreground/60 h-1.5 w-1.5 animate-pulse rounded-full [animation-delay:0ms]" />
        <span className="bg-muted-foreground/60 h-1.5 w-1.5 animate-pulse rounded-full [animation-delay:150ms]" />
        <span className="bg-muted-foreground/60 h-1.5 w-1.5 animate-pulse rounded-full [animation-delay:300ms]" />
      </div>
      <span
        ref={timerRef}
        className="font-mono text-[10px] tabular-nums transition-colors"
      />
    </div>
  );
};

const HideReasoning: FC = () => null;

// Optional card tools must never suspend the whole reply.
const GeneratedCardActions = dynamic(
  () =>
    import("@/components/pages/sidebar/chat/generated-card-actions").then(
      (m) => m.GeneratedCardActions,
    ),
  { ssr: false },
);

const AssistantMessage: FC = () => {
  const [editing, setEditing] = useState(false);
  const showReasoning = useStreamFlag("showReasoning");
  // Read here, handed to the boundary as a thunk it calls ONLY on a crash.
  const messageContent = useAuiState((s) => s.message.content);
  return (
    <AssistantEditContext.Provider value={() => setEditing(true)}>
      <MessagePrimitive.Root
        className="aui-assistant-message-root fade-in slide-in-from-bottom-1 animate-in relative mx-auto w-full max-w-(--thread-max-width) py-3 duration-150"
        data-role="assistant"
      >
        {editing ? (
          <AssistantEditInPlace onClose={() => setEditing(false)} />
        ) : (
          <>
            <AssistantMessageHeader />
            {/* Same bubble as the user turn, so a reply reads as its own block
                rather than as loose text under the previous one. Header and
                footer stay outside it, matching the user side. */}
            <div className="aui-assistant-message-content bg-bubble-assistant text-foreground mx-2 rounded-none px-4 py-2.5 leading-relaxed wrap-break-word empty:hidden">
              <StreamingIndicator />
              <AgentPlanHeader />
              {/* Per MESSAGE, not per thread: a reply whose markdown throws
                  used to unmount the whole thread through the outer boundary,
                  so the conversation stayed blank on every later visit and the
                  user lost every other message with it. */}
              <SectionBoundary
                source="chat.message_parts"
                detail={() =>
                  messageContent
                    .map((p) =>
                      p.type === "text" || p.type === "reasoning"
                        ? `[${p.type}]\n${p.text}`
                        : `[${p.type}]`,
                    )
                    .join("\n\n")
                }
              >
                <MessagePrimitive.Parts
                  components={{
                    Text: GuardedMarkdownText,
                    Reasoning: showReasoning ? Reasoning : HideReasoning,
                    ReasoningGroup: showReasoning
                      ? ReasoningGroup
                      : HideReasoning,
                    data: {
                      by_name: { task: () => null, error: PersistedErrorPart },
                    },
                    tools: { Fallback: ChatToolCard },
                  }}
                />
              </SectionBoundary>
              <TaskCardRenderer />
              <MessageError />
            </div>

            {messageContent.some(
              (part) => part.type === "text" && part.text.includes("```"),
            ) && <GeneratedCardActions />}
            <div className="aui-assistant-message-footer mt-1 ml-4 flex min-h-6 flex-wrap items-center gap-y-1">
              <BranchPicker />
              <AssistantActionBar />
              <AssistantMessageMeta />
            </div>
          </>
        )}
      </MessagePrimitive.Root>
    </AssistantEditContext.Provider>
  );
};

const AssistantEditInPlace: FC<{ onClose: () => void }> = (props) => {
  const t = useTranslations();
  const setEditing = useSetAtom(messageEditingAtom);
  useEffect(() => {
    setEditing(true);
    return () => setEditing(false);
  }, [setEditing]);
  const messageId = useAuiState((s) => s.message.id);
  const initialText = useAuiState((s) => {
    const parts = s.message.content;
    return parts
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n\n");
  });
  const threadMessage = useAuiState((s) => s.message);
  const [text, setText] = useState(initialText);
  const editMut = useEditMessageMutation();

  const handleSave = async () => {
    const convId = chatStore.get(convIdAtom);
    if (!convId) return;

    // Prefer the RAW useChat parts (getExternalStoreMessages is the accessor the
    // AI-SDK runtime itself uses): writing aui-CONVERTED shapes back into ai-sdk
    // state corrupts non-text parts (file/task/error) on the next render.
    const liveParts =
      getExternalStoreMessages<ChatUIMessage>(threadMessage)[0]?.parts ?? [];
    const newParts: MessagePart[] = [];
    let textInjected = false;
    for (const p of liveParts) {
      if (p.type === "text") {
        if (!textInjected) {
          newParts.push({ type: "text", text });
          textInjected = true;
        }
      } else if (p.type !== "data-error") {
        // Rewriting the text is how a user repairs a failed generation; keeping
        // the error marker would leave the turn excluded from every later request.
        newParts.push(p);
      }
    }
    if (!textInjected) newParts.push({ type: "text", text });

    const items = partsToItems(newParts);

    // The mutation's onError already toasts; catch here so a rejected
    // mutateAsync (e.g. the message vanished from the local DB, a swipe/branch
    // race) does not escape this handler as an unhandled rejection.
    try {
      await editMut.mutateAsync({
        convId,
        msgId: messageId,
        body: { items },
      });
    } catch {
      return;
    }

    // The rebuild is best-effort: the write already landed, and a reader that
    // throws (SQLocal contention on iOS) must not strand the editor open.
    replaceMessageParts(messageId, () => newParts);
    try {
      await reloadLiveThreadFromDb(convId);
    } catch {
      // The patch above already reflects the edit on screen.
    }

    props.onClose();
  };

  return (
    <div className="aui-assistant-edit-in-place flex flex-col gap-2 px-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(20, Math.max(4, text.split("\n").length + 1))}
        autoFocus
        className="max-h-[40dvh] overflow-y-auto font-sans text-sm"
      />
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={props.onClose}
          disabled={editMut.isPending}
        >
          {t("CHAT.ACTION.CANCEL")}
        </Button>
        <Button size="sm" onClick={handleSave} disabled={editMut.isPending}>
          {t("COMMON.SAVE")}
        </Button>
      </div>
    </div>
  );
};

const AssistantMessageMeta: FC = () => {
  const t = useTranslations();
  const meta = useMessageMeta();

  if (!meta) return null;

  const hasTokens = meta.inputTokens != null || meta.outputTokens != null;
  const hasCost = meta.cost != null && meta.cost > 0;
  if (!hasTokens && !hasCost) return null;

  return (
    <div className="text-muted-foreground ml-auto flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
      {hasTokens && (
        <>
          <span>
            {meta.inputTokens ?? 0} {t("CHAT.TOKENS_IN")}
          </span>
          <span>
            {meta.outputTokens ?? 0} {t("CHAT.TOKENS_OUT")}
          </span>
        </>
      )}
      {hasCost && (
        <>
          {hasTokens && <span className="opacity-40">|</span>}
          <span>${formatUsdAmount(meta.cost!)}</span>
        </>
      )}
    </div>
  );
};

const ModelLabel: FC = () => {
  const meta = useMessageMeta();
  const pricingQuery = usePricingCatalogQuery();
  const customProvidersQuery = useCustomProvidersQuery();

  if (!meta?.model) return null;

  if (isCustomModelId(meta.model)) {
    const parsed = parseCustomModelId(meta.model);
    const provider = parsed
      ? customProvidersQuery.data?.find((p) => p.id === parsed.providerId)
      : undefined;
    const label =
      provider?.models.find((m) => m.key === parsed?.modelKey)?.label ??
      parsed?.modelKey ??
      meta.model;
    return (
      <span className="flex items-center gap-1.5">
        <Icon name="server" className="size-3" />
        <span className="opacity-70">
          {provider ? `${provider.name} / ${label}` : label}
        </span>
      </span>
    );
  }

  const modelData = pricingQuery.data?.models.find(
    (m) => m.model_name === meta.model,
  );
  const vendorName = modelData?.vendor ?? "";

  return (
    <span className="flex items-center gap-1.5">
      {vendorName && <VendorIcon vendor={vendorName} size={12} />}
      <span className="opacity-70">{meta.model}</span>
    </span>
  );
};

const AssistantMessageHeader: FC = () => {
  const speakingCharacter = useSpeakingCharacter();
  const lorebookSpeaker = useLorebookSpeaker();
  const character = speakingCharacter ?? lorebookSpeaker;
  const meta = useMessageMeta();

  // A streaming reply has no persisted row yet, so the model label is absent
  // while the character is already known.
  if (!character && !meta?.model) return null;

  return (
    <div className="text-muted-foreground mb-1 ml-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
      {character ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <RpAvatar
            mediaId={character.avatarMediaId}
            name={character.name}
            className="size-[calc(1.25rem*var(--chat-avatar,1))]"
          />
          <span className="text-foreground truncate font-medium">
            {character.name}
          </span>
        </span>
      ) : null}
      <ModelLabel />
    </div>
  );
};

const DeleteMessageButton: FC = () => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const deleteMut = useDeleteMessageMutation();
  const [armed, setArmed] = useState(false);
  const disarmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (disarmTimerRef.current) clearTimeout(disarmTimerRef.current);
    disarmTimerRef.current = null;
  };

  useEffect(() => clearTimer, []);

  const handleClick = () => {
    if (!armed) {
      setArmed(true);
      clearTimer();
      disarmTimerRef.current = setTimeout(() => setArmed(false), 3000);
      return;
    }

    clearTimer();
    setArmed(false);

    const convId = chatStore.get(convIdAtom);
    if (!convId) return;

    deleteMut.mutate({ convId, msgId: messageId });
  };

  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.DELETE")}
      onClick={handleClick}
      className={cn(
        armed &&
          "bg-destructive/15 text-destructive hover:bg-destructive/25 hover:text-destructive",
      )}
    >
      <Icon name="trash-2" />
    </TooltipIconButton>
  );
};

const MEDIA_OUTPUT_RE = /^!\[(?:audio|image|video)\]\(/;

const BranchButton: FC = () => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const aui = useAui();
  const forkMut = useForkConversationMutation();

  const handleClick = async () => {
    const convId = chatStore.get(convIdAtom);
    if (!convId || forkMut.isPending) return;
    try {
      const res = await forkMut.mutateAsync({ convId, messageId });
      aui.threads().switchToThread(res.id);
      toast.success(t("CHAT.SUCCESS.BRANCHED"));
    } catch {
      toast.error(t("CHAT.SUCCESS.BRANCH_FAILED"));
    }
  };

  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.BRANCH")}
      onClick={handleClick}
      disabled={forkMut.isPending}
    >
      <Icon name="git-branch" />
    </TooltipIconButton>
  );
};

function SendToStudioAction() {
  const t = useTranslations();
  const aui = useAui();
  const meta = useMessageMeta();
  const openStudio = useOpenStudio();
  const send = async () => {
    const message = aui.message().getState();
    const raw = getExternalStoreMessages<ChatUIMessage>(message)[0];
    const parts =
      raw?.parts ??
      message.content.flatMap((part): MessagePart[] => {
        if (part.type === "text") return [{ type: "text", text: part.text }];
        if (part.type === "image")
          return [{ type: "file", url: part.image, mediaType: "image/png" }];
        if (part.type === "file")
          return [{ type: "file", url: part.data, mediaType: part.mimeType }];
        return [];
      });
    const sourceConvId = aui.threadListItem().getState().remoteId ?? undefined;
    const handoff = await messageToStudio(
      parts,
      {
        sourceConvId,
        sourceMessageId: message.id,
        model: meta?.model ?? undefined,
      },
      async (id) => {
        const media = await mediaStore.get(id);
        if (!media || !/^(image|video)\//.test(media.mimeType)) return null;
        const url =
          media.r2Url ??
          (media.dataBase64 &&
            mediaBlobUrl(id, media.dataBase64, media.mimeType));
        return url
          ? { url, mime: media.mimeType, prompt: media.promptText }
          : null;
      },
    );
    openStudio(handoff);
  };
  return (
    <TooltipIconButton
      tooltip={t("CHAT.STUDIO.SEND")}
      onClick={() => send().catch((e) => handleError(e, t))}
    >
      <Icon name="arrow-right" />
    </TooltipIconButton>
  );
}

const AssistantActionBar: FC = () => {
  const t = useTranslations();
  const beginEdit = useContext(AssistantEditContext);
  const isMobile = useIsMobile();
  const messageId = useAuiState((s) => s.message.id);
  const isMediaOutput = useAuiState((s) => {
    const parts = s.message.content;
    const text = parts
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("")
      .trim();
    return text.length > 0 && MEDIA_OUTPUT_RE.test(text);
  });
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide={isMobile ? undefined : "not-last"}
      className="aui-assistant-action-bar-root text-muted-foreground col-start-3 row-start-2 -ml-1 flex gap-1"
    >
      {!isMediaOutput && (
        <ActionBarPrimitive.Copy asChild>
          <TooltipIconButton tooltip={t("CHAT.ACTION.COPY")}>
            <AuiIf condition={(s) => s.message.isCopied}>
              <Icon name="check" />
            </AuiIf>
            <AuiIf condition={(s) => !s.message.isCopied}>
              <Icon name="copy" />
            </AuiIf>
          </TooltipIconButton>
        </ActionBarPrimitive.Copy>
      )}
      <ActionBarPrimitive.Reload asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.REFRESH")}>
          <Icon name="refresh-cw" />
        </TooltipIconButton>
      </ActionBarPrimitive.Reload>
      <BranchButton />
      {!isMediaOutput && <VoiceButton />}
      <RequestLogButton msgId={messageId} />
      {beginEdit && !isMediaOutput && (
        <TooltipIconButton tooltip={t("CHAT.ACTION.EDIT")} onClick={beginEdit}>
          <Icon name="pencil" />
        </TooltipIconButton>
      )}
      <SendToStudioAction />
      <DeleteMessageButton />
    </ActionBarPrimitive.Root>
  );
};

const VoiceButton: FC = () => {
  const t = useTranslations();
  const settings = useVoiceSettingsQuery().data;
  const messageId = useAuiState((s) => s.message.id);
  const text = useAuiState((s) =>
    s.message.content
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n"),
  );
  const playback = useAtomValue(voicePlaybackAtom);
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const chatVoice = useChatSettingsQuery(convId ?? undefined).data
    ?.voiceEnabled;
  const autoplay = settings?.autoplay ?? false;
  useEffect(() => {
    if (autoplay) primeVoicePlayback();
  }, [autoplay]);
  if (!settings?.apiKey || chatVoice === false || !text.trim()) return null;
  const mine = playback?.key === messageId ? playback : null;
  if (!mine) {
    return (
      <TooltipIconButton
        tooltip={t("CHAT.VOICE.PLAY")}
        onClick={() =>
          speakMessage(messageId, text).catch((e) => handleError(e, t))
        }
      >
        <Icon name="volume-2" />
      </TooltipIconButton>
    );
  }
  return (
    <>
      {mine.loading ? (
        <TooltipIconButton tooltip={t("CHAT.VOICE.LOADING")} disabled>
          <Icon name="loader" className="animate-spin" />
        </TooltipIconButton>
      ) : (
        <TooltipIconButton
          tooltip={t(mine.paused ? "CHAT.VOICE.RESUME" : "CHAT.VOICE.PAUSE")}
          onClick={mine.paused ? resumeVoice : pauseVoice}
        >
          <Icon name={mine.paused ? "play" : "pause"} />
        </TooltipIconButton>
      )}
      <TooltipIconButton tooltip={t("CHAT.VOICE.STOP")} onClick={stopVoice}>
        <Icon name="square" />
      </TooltipIconButton>
    </>
  );
};

// The persona is the user's own face in an RP, so it belongs on their turns the
// way a character avatar belongs on the reply. Null whenever no persona is
// bound, which is the ordinary non-RP case.
const UserPersonaAvatar: FC = () => {
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const settings = useChatSettingsQuery(convId ?? undefined).data;
  const personas = usePersonasQuery().data;
  const meta = useMessageMeta();
  const personaId =
    meta?.personaId ??
    (settings?.personaId && settings.personaId !== NONE_VALUE
      ? settings.personaId
      : null);
  const persona = personas?.find((p) => p.id === personaId);
  if (!persona) return null;
  const name = persona.title || persona.name;
  return (
    // Avatar first, like the assistant header: mirroring the order instead
    // reads as a different component rather than the same one on the other side.
    <div className="text-muted-foreground col-span-full col-start-1 row-start-1 mr-4 mb-1 flex items-center justify-end gap-1.5 text-[11px]">
      <RpAvatar
        mediaId={persona.avatarMediaId}
        name={name}
        className="size-[calc(1.25rem*var(--chat-avatar,1))]"
      />
      <span className="text-foreground truncate font-medium">{name}</span>
    </div>
  );
};

const UserMessage: FC = () => {
  const [editing, setEditing] = useState(false);
  return (
    <AssistantEditContext.Provider value={() => setEditing(true)}>
      <MessagePrimitive.Root
        className="aui-user-message-root fade-in slide-in-from-bottom-1 animate-in mx-auto grid w-full max-w-(--thread-max-width) auto-rows-auto grid-cols-[minmax(72px,1fr)_minmax(0,auto)] content-start gap-y-2 px-2 py-3 duration-150 [&:where(>*)]:col-start-2"
        data-role="user"
      >
        {editing ? (
          <div className="col-start-2">
            <AssistantEditInPlace onClose={() => setEditing(false)} />
          </div>
        ) : (
          <>
            <UserPersonaAvatar />
            <UserMessageAttachments />

            <div className="aui-user-message-content peer bg-bubble-user text-foreground col-start-2 row-start-3 max-w-full rounded-none px-4 py-2.5 wrap-break-word empty:hidden">
              <MessagePrimitive.Parts components={{ Text: MarkdownText }} />
            </div>

            <div className="aui-user-message-footer col-span-full col-start-1 row-start-4 flex min-h-6 items-center justify-end gap-2 peer-empty:hidden">
              <UserActionBar />
              <BranchPicker className="aui-user-branch-picker -mr-1" />
            </div>
          </>
        )}
      </MessagePrimitive.Root>
    </AssistantEditContext.Provider>
  );
};

const UserActionBar: FC = () => {
  const t = useTranslations();
  const beginEdit = useContext(AssistantEditContext);
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide={useIsMobile() ? undefined : "not-last"}
      className="aui-user-action-bar-root text-muted-foreground flex gap-1"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.COPY")}>
          <AuiIf condition={(s) => s.message.isCopied}>
            <Icon name="check" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <Icon name="copy" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      {beginEdit && (
        <TooltipIconButton tooltip={t("CHAT.ACTION.EDIT")} onClick={beginEdit}>
          <Icon name="pencil" />
        </TooltipIconButton>
      )}
      <SendToStudioAction />
      <DeleteMessageButton />
    </ActionBarPrimitive.Root>
  );
};

const EditComposer: FC = () => {
  const t = useTranslations();
  const isMobile = useIsMobile();
  const setEditing = useSetAtom(messageEditingAtom);
  useEffect(() => {
    setEditing(true);
    return () => setEditing(false);
  }, [setEditing]);
  return (
    <MessagePrimitive.Root className="aui-edit-composer-wrapper mx-auto flex w-full max-w-(--thread-max-width) flex-col px-2 py-3">
      <ComposerPrimitive.Root className="aui-edit-composer-root bg-muted ml-auto flex w-full max-w-[85%] flex-col rounded-none">
        <ComposerPrimitive.Input
          className="aui-edit-composer-input text-foreground max-h-[40dvh] min-h-14 w-full resize-none overflow-y-auto bg-transparent p-4 text-base outline-none sm:text-sm"
          autoFocus
          submitMode={isMobile ? "none" : "enter"}
        />
        <div className="aui-edit-composer-footer mx-3 mb-3 flex items-center gap-2 self-end">
          <ComposerPrimitive.Cancel asChild>
            <Button variant="ghost" size="sm">
              {t("CHAT.ACTION.CANCEL")}
            </Button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <Button size="sm">{t("CHAT.ACTION.UPDATE")}</Button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
};

const BranchPicker: FC<BranchPickerPrimitive.Root.Props> = (props) => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const branchCount = useAuiState((s) => s.message.branchCount);
  const setActiveBranchMut = useSetActiveBranchMutation();
  const lastIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!messageId) return;
    if (lastIdRef.current === null) {
      lastIdRef.current = messageId;
      return;
    }
    if (lastIdRef.current === messageId) return;
    lastIdRef.current = messageId;
    if (branchCount < 2) return;
    const convId = chatStore.get(convIdAtom);
    if (!convId) return;
    setActiveBranchMut.mutate({ convId, msgId: messageId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId, branchCount]);
  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      className={cn(
        "aui-branch-picker-root text-muted-foreground mr-2 -ml-2 inline-flex items-center text-xs",
        props.className,
      )}
      {...props}
    >
      <BranchPickerPrimitive.Previous asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.PREVIOUS")}>
          <Icon name="chevron-left" />
        </TooltipIconButton>
      </BranchPickerPrimitive.Previous>
      <span className="aui-branch-picker-state font-medium">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.NEXT")}>
          <Icon name="chevron-right" />
        </TooltipIconButton>
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
};
