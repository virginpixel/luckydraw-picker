"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmBar from "../confirm-bar";
import {
  clearDraw,
  drawInProgress,
  Entry,
  isSampleEntries,
  randomEntry,
  resultsCsv,
  resultsText,
  useDrawStore,
} from "../draw-store";
import ThemeToggle from "../theme-toggle";
import styles from "../page.module.css";

export default function DrawPage() {
  const router = useRouter();
  const { state, setState, hydrated } = useDrawStore();
  const [rollingEntry, setRollingEntry] = useState(
    randomEntry(state.available),
  );
  const [drawKey, setDrawKey] = useState(0);
  const [confirming, setConfirming] = useState<"reset" | "restart" | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [canPresent, setCanPresent] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const lastKeyAction = useRef(0);
  const [copied, setCopied] = useState(false);

  const filledSlots = state.winners.filter(Boolean).length;
  const poolExhausted =
    state.available.length === 0 && !state.current && !state.isRolling;
  const drawComplete =
    state.winners.length > 0 &&
    (filledSlots === state.winners.length || poolExhausted);
  const isFinalSelection =
    Boolean(state.current) &&
    (filledSlots === state.winners.length - 1 || state.available.length === 1);
  const progressText = useMemo(
    () => `${filledSlots} ${filledSlots === 1 ? "winner" : "winners"} selected`,
    [filledSlots],
  );
  const displayedWinners = drawComplete
    ? state.winners.filter((winner): winner is Entry => Boolean(winner))
    : state.winners;

  useEffect(() => {
    if (hydrated && !state.event) {
      router.replace("/");
    }
  }, [hydrated, router, state.event]);

  useEffect(() => {
    if (!state.isRolling || state.available.length === 0) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const interval = window.setInterval(
      () => {
        setRollingEntry((previous) =>
          randomEntry(state.available, previous?.id),
        );
      },
      reducedMotion ? 120 : 24,
    );

    return () => window.clearInterval(interval);
  }, [state.available, state.isRolling]);

  function beginRolling(pool = state.available) {
    const first = randomEntry(pool);
    if (!first) {
      setState((current) => ({
        ...current,
        current: null,
        isRolling: false,
        message: `${filledSlots} ${filledSlots === 1 ? "winner" : "winners"} selected`,
        error: "",
      }));
      return false;
    }

    if (pool.length === 1) {
      setRollingEntry(first);
      setState((current) => ({
        ...current,
        current: first,
        isRolling: false,
        message: "Final entry remaining",
        error: "",
      }));
      return true;
    }

    setRollingEntry(first);
    setState((current) => ({
      ...current,
      current: null,
      isRolling: true,
      message: "Entries are rolling. Stop when you are ready",
      error: "",
    }));
    return true;
  }

  function stopDraw() {
    if (!state.isRolling || !rollingEntry) {
      return;
    }

    setState((current) => ({
      ...current,
      current: rollingEntry,
      isRolling: false,
      message: "Confirm the winner, or mark absent to draw again",
    }));
    setDrawKey((key) => key + 1);
  }

  function confirmSelection() {
    if (!state.current) {
      return;
    }

    const openSlot = state.winners.findIndex((winner) => winner === null);
    if (openSlot === -1) {
      return;
    }

    const updatedWinners = [...state.winners];
    updatedWinners[openSlot] = state.current;
    const updatedAvailable = state.available.filter(
      (entry) => entry.id !== state.current?.id,
    );
    const drawEnds =
      openSlot === state.winners.length - 1 || updatedAvailable.length === 0;
    const finalEntry =
      !drawEnds && updatedAvailable.length === 1
        ? updatedAvailable[0]
        : null;
    const selectedCount = openSlot + 1;

    setState((current) => ({
      ...current,
      winners: updatedWinners,
      available: updatedAvailable,
      current: finalEntry,
      isRolling: !drawEnds && !finalEntry,
      message: drawEnds
        ? `${selectedCount} ${selectedCount === 1 ? "winner" : "winners"} selected`
        : finalEntry
          ? "Final entry remaining"
          : `Winner ${selectedCount} confirmed. Rolling the next entry`,
      error: "",
    }));

    if (finalEntry) {
      setDrawKey((key) => key + 1);
    }

    if (!drawEnds && !finalEntry) {
      setRollingEntry(randomEntry(updatedAvailable));
    }
  }

  function retake() {
    if (!state.current) {
      return;
    }

    const removedValue = state.current.value;
    const updatedAvailable = state.available.filter(
      (entry) => entry.id !== state.current?.id,
    );
    const continuing = updatedAvailable.length > 0;

    setRollingEntry(randomEntry(updatedAvailable));
    const absentEntry = state.current;
    setState((current) => ({
      ...current,
      available: updatedAvailable,
      absent: [...current.absent, absentEntry],
      current: null,
      isRolling: continuing,
      message: continuing
        ? `${removedValue} removed. Rolling again`
        : `${filledSlots} ${filledSlots === 1 ? "winner" : "winners"} selected. No entries remain`,
      error: "",
    }));
  }

  function restartDraw() {
    setState(clearDraw);
    setRollingEntry(randomEntry(state.entries));
    setConfirming(null);
  }

  const togglePresent = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const sync = () => setPresenting(Boolean(document.fullscreenElement));
    // Full screen is not offered where the browser does not support it (iPhone Safari).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanPresent(Boolean(document.fullscreenEnabled));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const phase = drawComplete
    ? "complete"
    : state.isRolling
      ? "rolling"
      : state.current
        ? "selected"
        : "ready";

  // Keyboard and presenter-clicker control. Clickers send PageDown / arrow keys.
  // Next key: draw, stop, or confirm the shown winner. A: mark absent. F: full screen.
  const keyActions = useRef({ phase, confirming, primary: () => {}, absent: () => {} });
  useEffect(() => {
    keyActions.current = {
      phase,
      confirming,
      primary: () => {
        if (phase === "ready") beginRolling();
        else if (phase === "rolling") stopDraw();
        else if (phase === "selected") confirmSelection();
      },
      absent: () => {
        if (phase === "selected") retake();
      },
    };
  });

  useEffect(() => {
    const nextKeys = [" ", "Enter", "PageDown", "ArrowRight", "ArrowDown"];
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      ) {
        return;
      }
      const actions = keyActions.current;
      // While a confirm bar is open, only its own buttons and Escape do anything.
      if (actions.confirming) return;

      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const onControl = target.tagName === "BUTTON" || target.tagName === "A";
      let run: (() => void) | null = null;
      if (nextKeys.includes(key)) {
        // Space and Enter on a focused button already press that button.
        if ((key === " " || key === "Enter") && onControl) return;
        run = actions.primary;
      } else if (key === "a") {
        run = actions.absent;
      } else if (key === "f") {
        run = togglePresent;
      }
      if (!run) return;
      event.preventDefault();
      // Ignore a second press within half a second, so a double click on the
      // clicker cannot stop and confirm in one go.
      const now = Date.now();
      if (now - lastKeyAction.current < 500) return;
      lastKeyAction.current = now;
      run();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePresent]);

  // When the buttons change (Draw -> Stop -> Confirm), keep keyboard focus on the
  // new main button instead of dropping it on the page.
  useEffect(() => {
    const active = document.activeElement;
    if (
      !active ||
      active === document.body ||
      controlsRef.current?.contains(active)
    ) {
      primaryRef.current?.focus({ preventScroll: true });
    }
  }, [phase, confirming]);

  const sample = isSampleEntries(state.entries);
  const slotNumber = Math.min(filledSlots + 1, state.winners.length);
  const absentList =
    state.absent.length > 0 ? (
      <p className={styles.absentList}>
        Marked absent: {state.absent.map((entry) => entry.value).join(", ")}
      </p>
    ) : null;

  async function copyResults() {
    try {
      await navigator.clipboard.writeText(resultsText(state));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setState((current) => ({ ...current, error: "Copy did not work in this browser. Use Download CSV." }));
    }
  }

  function downloadResults() {
    const blob = new Blob([resultsCsv(state)], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${(state.event?.name || "lucky-draw").replace(/[\\/:*?"<>|]+/g, "-")} winners.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  const inProgress = drawInProgress(state);
  const winnerSize =
    displayedWinners.length <= 3
      ? styles.winnersLarge
      : displayedWinners.length <= 8
        ? styles.winnersMedium
        : displayedWinners.length <= 20
          ? styles.winnersSmall
          : styles.winnersCompact;

  if (!hydrated || !state.event) {
    return <main className={`${styles.page} ${styles.loadingPage}`} />;
  }

  const winnerCards = (list: (Entry | null)[], className = "") => (
    <div className={`${styles.winnerGrid} ${className}`}>
      {list.map((winner, index) => (
        <article
          className={`${styles.winnerSlot} ${winner ? styles.filledSlot : ""}`}
          key={winner?.id ?? index}
        >
          <span className={styles.slotIndex}>
            {String(index + 1).padStart(2, "0")}
          </span>
          {winner ? (
            <div className={styles.winnerDetails}>
              <strong>{winner.value}</strong>
              {winner.name ? <span>{winner.name}</span> : null}
            </div>
          ) : (
            <p>Waiting for a winner</p>
          )}
        </article>
      ))}
    </div>
  );

  return (
    <main
      className={`${styles.page} ${styles.drawPage} ${presenting ? styles.presenting : ""}`}
    >
      <header className={styles.drawHeader}>
        <button
          className={`${styles.backButton} ${styles.operatorOnly}`}
          onClick={() => router.push("/")}
          type="button"
          aria-label="Back to configuration"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 18 9 12l6-6" />
          </svg>
        </button>
        <div className={styles.drawIdentity}>
          <span>{state.event.name}</span>
          <strong>
            {progressText}
            {sample ? <em className={styles.sampleTag}>Sample entries</em> : null}
          </strong>
        </div>
        <div className={styles.drawHeaderUtilities}>
          <div className={styles.operatorOnly}>
            <ThemeToggle />
          </div>
          <div className={styles.drawHeaderActions}>
            <div className={styles.poolCount}>
              <strong>{state.available.length}</strong>
              <span>in pool</span>
            </div>
            {canPresent ? (
              <button
                className={`${styles.resetButton} ${styles.presentButton}`}
                onClick={togglePresent}
                type="button"
                aria-pressed={presenting}
                title="Full screen (F)"
              >
                {presenting ? "Exit full screen" : "Full screen"}
              </button>
            ) : null}
            <button
              className={`${styles.resetButton} ${styles.operatorOnly}`}
              onClick={() => setConfirming("reset")}
              type="button"
              disabled={!inProgress || confirming !== null}
            >
              Reset event
            </button>
          </div>
        </div>
      </header>

      <section
        className={`${styles.publicStage} ${drawComplete ? styles.stageComplete : ""}`}
        aria-live={state.isRolling ? "off" : "polite"}
      >
        <div className={styles.statusRow}>
          <span>{drawComplete ? "" : state.message}</span>
        </div>

        <div className={styles.stage}>
          {drawComplete ? (
            <div className={styles.completeState}>
              <h1>{filledSlots === 1 ? "Winner" : "Winners"}</h1>
              {winnerCards(displayedWinners, `${styles.stageWinners} ${winnerSize}`)}
              {absentList}
            </div>
          ) : state.isRolling && rollingEntry ? (
            <div className={styles.rollingEntrant} key={rollingEntry.id}>
              <p>Drawing winner {slotNumber} of {state.winners.length}</p>
              <strong>{rollingEntry.value}</strong>
              {rollingEntry.name ? <span>{rollingEntry.name}</span> : null}
            </div>
          ) : state.current ? (
            <div className={styles.drawnEntrant} key={drawKey}>
              <p>Winner {slotNumber} of {state.winners.length}</p>
              <strong>{state.current.value}</strong>
              {state.current.name ? <span>{state.current.name}</span> : null}
            </div>
          ) : (
            <div className={styles.readyState}>
              <span className={styles.readyNumber}>?</span>
              <h1>Draw your first entry</h1>
              <p>
                {state.winners.length} winner {state.winners.length === 1 ? "slot is" : "slots are"} waiting.
              </p>
            </div>
          )}
        </div>

        <div className={styles.controls} ref={controlsRef}>
          {confirming === "reset" ? (
            <ConfirmBar
              title="Reset this draw?"
              detail={`${filledSlots} confirmed ${filledSlots === 1 ? "winner is" : "winners are"} cleared and every entry goes back in the pool.`}
              confirmLabel="Reset draw"
              onConfirm={restartDraw}
              onCancel={() => setConfirming(null)}
            />
          ) : null}
          {!confirming && phase === "ready" ? (
            <button
              ref={primaryRef}
              className={styles.primaryButton}
              onClick={() => beginRolling()}
              type="button"
            >
              Draw an entry
            </button>
          ) : null}
          {!confirming && phase === "rolling" ? (
            <button
              ref={primaryRef}
              className={`${styles.primaryButton} ${styles.stopButton}`}
              onClick={stopDraw}
              type="button"
            >
              Stop
            </button>
          ) : null}
          {!confirming && phase === "selected" ? (
            <>
              <button
                ref={primaryRef}
                className={styles.primaryButton}
                onClick={confirmSelection}
                type="button"
              >
                {isFinalSelection ? "Confirm and finish" : "Confirm winner"}
              </button>
              <button
                className={styles.secondaryButton}
                onClick={retake}
                type="button"
              >
                {state.available.length === 1
                  ? "Mark absent and finish"
                  : "Absent – redraw"}
              </button>
            </>
          ) : null}
          {!confirming && phase === "complete" ? (
            <div className={`${styles.completeActions} ${styles.operatorOnly}`}>
              <button
                ref={primaryRef}
                className={styles.secondaryButton}
                onClick={copyResults}
                type="button"
              >
                {copied ? "Copied" : "Copy winners"}
              </button>
              <button
                className={styles.secondaryButton}
                onClick={downloadResults}
                type="button"
              >
                Download CSV
              </button>
              <button
                className={styles.secondaryButton}
                onClick={() => setConfirming("restart")}
                type="button"
              >
                Start a new draw
              </button>
            </div>
          ) : null}
          {confirming === "restart" ? (
            <ConfirmBar
              title="Start over with this entry list?"
              detail="Current winners will be cleared."
              confirmLabel="Start new draw"
              onConfirm={restartDraw}
              onCancel={() => setConfirming(null)}
            />
          ) : null}
        </div>
        {phase !== "complete" ? (
          <p className={`${styles.keyHint} ${styles.operatorOnly}`}>
            <kbd>Space</kbd> or clicker: draw, stop, confirm. <kbd>A</kbd>: absent.
            {canPresent ? (
              <>
                {" "}
                <kbd>F</kbd>: full screen.
              </>
            ) : null}
          </p>
        ) : null}
        {state.error ? (
          <p className={styles.drawError} role="alert">
            {state.error}
          </p>
        ) : null}
      </section>

      {drawComplete ? null : (
        <section className={styles.winnersSection}>
          <div className={styles.winnersHeading}>
            <div>
              <h2>Winners</h2>
              <p>{progressText}</p>
            </div>
          </div>
          {winnerCards(displayedWinners)}
          {absentList}
        </section>
      )}
    </main>
  );
}
