"use client";

import { ChangeEvent, FormEvent, useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmBar from "./confirm-bar";
import NumberStepper from "./number-stepper";
import {
  clearDraw,
  drawInProgress,
  entriesFromText,
  Entry,
  EntryMode,
  initialDrawState,
  isSampleEntries,
  MAX_NUMBER_ENTRIES,
  mockEntries,
  numberedEntries,
  parseEntriesCsv,
  useDrawStore,
} from "./draw-store";
import ThemeToggle from "./theme-toggle";
import styles from "./page.module.css";

export default function Home() {
  const router = useRouter();
  const { state, setState, hydrated } = useDrawStore();
  const [eventName, setEventName] = useState("");
  const [winnerCount, setWinnerCount] = useState("3");
  const [setupError, setSetupError] = useState("");
  const [confirming, setConfirming] = useState<"new-event" | "clear-winners" | null>(
    null,
  );
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const setFieldInvalid = useCallback((field: string, invalid: boolean) => {
    setInvalidFields((fields) =>
      fields[field] === invalid ? fields : { ...fields, [field]: invalid },
    );
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function resetEntries(entries: Entry[], message: string) {
    setState((current) => ({
      ...current,
      entries,
      available: entries,
      winners: Array.from(
        { length: current.event?.winnerCount ?? 0 },
        () => null,
      ),
      current: null,
      isRolling: false,
      message,
      error: "",
    }));
  }

  function createEvent(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const name = eventName.trim();
    const count = Number(winnerCount);

    if (!name) {
      setSetupError("Enter an event name.");
      return;
    }

    if (!Number.isInteger(count) || count < 1) {
      setSetupError("Winner count must be a positive whole number.");
      return;
    }

    setState((current) => ({
      ...current,
      event: { name, winnerCount: count },
      available: current.entries,
      winners: Array.from({ length: count }, () => null),
      current: null,
      isRolling: false,
      message: `${current.entries.length} entries ready to draw`,
      error: "",
    }));
    setSetupError("");
  }

  function startNewEvent() {
    setConfirming(null);
    setState(initialDrawState);
    setEventName("");
    setWinnerCount("3");
    setSetupError("");
  }

  function selectMode(mode: EntryMode) {
    if (mode === "csv") {
      setState((current) => ({
        ...current,
        entryMode: mode,
        fileName: "Sample entries.csv",
      }));
      resetEntries(mockEntries, `${mockEntries.length} sample entries ready`);
      return;
    }

    if (mode === "manual") {
      const entries = entriesFromText(state.manualText);
      setState((current) => ({ ...current, entryMode: mode }));
      resetEntries(entries, `${entries.length} pasted entries ready`);
      return;
    }

    const entries = numberedEntries(state.numberTotal);
    setState((current) => ({ ...current, entryMode: mode }));
    resetEntries(entries, `Numbers 1 to ${state.numberTotal} ready`);
  }

  async function importCsv(fileEvent: ChangeEvent<HTMLInputElement>) {
    const file = fileEvent.target.files?.[0];
    fileEvent.target.value = "";
    if (!file) {
      return;
    }

    try {
      const imported = parseEntriesCsv(await file.text());
      setState((current) => ({
        ...current,
        entryMode: "csv",
        entries: imported,
        available: imported,
        winners: Array.from(
          { length: current.event?.winnerCount ?? 0 },
          () => null,
        ),
        current: null,
        isRolling: false,
        fileName: file.name,
        message: `${imported.length} entries imported and ready`,
        error: "",
      }));
    } catch (importError) {
      setState((current) => ({
        ...current,
        error:
          importError instanceof Error
            ? importError.message
            : "This CSV could not be imported.",
      }));
    }
  }

  function updateManualEntries(input: ChangeEvent<HTMLTextAreaElement>) {
    const manualText = input.target.value;
    const entries = entriesFromText(manualText);
    setState((current) => ({
      ...current,
      manualText,
      entries,
      available: entries,
      winners: Array.from(
        { length: current.event?.winnerCount ?? 0 },
        () => null,
      ),
      current: null,
      isRolling: false,
      message: `${entries.length} pasted entries ready`,
      error: "",
    }));
  }

  function updateNumberTotal(total: number) {
    const safeTotal = Math.min(MAX_NUMBER_ENTRIES, Math.max(1, total));
    const entries = numberedEntries(safeTotal);
    setState((current) => ({
      ...current,
      numberTotal: safeTotal,
      entries,
      available: entries,
      winners: Array.from(
        { length: current.event?.winnerCount ?? 0 },
        () => null,
      ),
      current: null,
      isRolling: false,
      message: `Numbers 1 to ${safeTotal} ready`,
      error: "",
    }));
  }

  function renameEvent(name: string) {
    setNameDraft(name);
    const trimmed = name.trim();
    if (trimmed) {
      setState((current) =>
        current.event ? { ...current, event: { ...current.event, name: trimmed } } : current,
      );
    }
  }

  function updateWinnerCount(count: number) {
    setState((current) =>
      current.event
        ? {
            ...current,
            event: { ...current.event, winnerCount: count },
            winners: Array.from({ length: count }, () => null),
          }
        : current,
    );
  }

  if (!hydrated) {
    return <main className={`${styles.page} ${styles.loadingPage}`} />;
  }

  if (!state.event) {
    return (
      <main className={`${styles.page} ${styles.setupPage}`}>
        <section className={styles.setupShell}>
          <div className={styles.setupIntro}>
            <div className={styles.setupTopBar}>
              <div className={styles.brand}>
                <span className={styles.brandMark} aria-hidden="true">
                  <span className={styles.brandIcon} />
                </span>
                <span>Lucky Draw</span>
              </div>
              <ThemeToggle />
            </div>
            <div>
              <p className={styles.eyebrow}>Create an event</p>
              <h1>Set the draw, then run the room.</h1>
              <p>
                Name your event and choose exactly how many winners you need.
              </p>
            </div>
          </div>

          <form className={styles.setupForm} onSubmit={createEvent} noValidate>
            <div className={styles.field}>
              <label htmlFor="event-name">Event name</label>
              <input
                id="event-name"
                value={eventName}
                onChange={(input) => setEventName(input.target.value)}
                placeholder="Enter event name"
                autoComplete="off"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="winner-count">Number of winners</label>
              <input
                id="winner-count"
                value={winnerCount}
                onChange={(input) =>
                  setWinnerCount(input.target.value.replace(/\D/g, ""))
                }
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
              />
            </div>
            {setupError ? (
              <p className={styles.error} role="alert">
                {setupError}
              </p>
            ) : null}
            <button className={styles.primaryButton} type="submit">
              Create event
            </button>
          </form>
        </section>
      </main>
    );
  }

  const locked = drawInProgress(state);
  const confirmedCount = state.winners.filter(Boolean).length;
  const sample = state.entryMode === "csv" && isSampleEntries(state.entries);
  const tooManyWinners =
    state.entries.length > 0 && state.event.winnerCount > state.entries.length;
  const hasInvalidField = Object.values(invalidFields).some(Boolean);
  const canStart =
    locked || (state.entries.length > 0 && !tooManyWinners && !hasInvalidField);

  return (
    <main className={`${styles.page} ${styles.configPage}`}>
      <header className={styles.configHeader}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            <span className={styles.brandIcon} />
          </span>
          <div className={styles.eventIdentity}>
            <span>Lucky Draw</span>
            <strong>{state.event.name}</strong>
          </div>
        </div>
        <div className={styles.configHeaderActions}>
          <ThemeToggle />
          <button
            className={styles.resetButton}
            onClick={() => setConfirming("new-event")}
            type="button"
          >
            New event
          </button>
        </div>
      </header>

      {confirming === "new-event" ? (
        <div className={styles.pageConfirm}>
          <ConfirmBar
            title="Start a new event?"
            detail="This clears the event name, the entries and any winners."
            confirmLabel="Start new event"
            onConfirm={startNewEvent}
            onCancel={() => setConfirming(null)}
          />
        </div>
      ) : null}

      <section className={styles.configShell}>
        <div className={styles.configIntro}>
          <p className={styles.eyebrow}>Entry source</p>
          <h1>Prepare the draw.</h1>
          <p>Choose one way to build the pool, then open the draw screen.</p>
        </div>

        <div className={styles.configPanel}>
          <div className={styles.eventFields}>
            <div className={styles.field}>
              <label htmlFor="config-event-name">Event name</label>
              <input
                id="config-event-name"
                value={nameDraft ?? state.event.name}
                onChange={(input) => renameEvent(input.target.value)}
                onBlur={() => setNameDraft(null)}
                autoComplete="off"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="config-winner-count">Winners</label>
              <NumberStepper
                id="config-winner-count"
                label="Winners"
                value={state.event.winnerCount}
                min={1}
                max={1000}
                onChange={updateWinnerCount}
                onValidityChange={(invalid) => setFieldInvalid("winners", invalid)}
                disabled={locked}
              />
            </div>
          </div>

          {locked ? (
            <div className={styles.lockNotice}>
              <strong>Draw in progress</strong>
              <span>
                {confirmedCount} {confirmedCount === 1 ? "winner" : "winners"} confirmed.
                Entries and the winner count are locked so the results stay as drawn.
              </span>
              {confirming === "clear-winners" ? (
                <ConfirmBar
                  title="Clear the draw?"
                  detail="All confirmed winners are cleared and every entry goes back in the pool."
                  confirmLabel="Clear draw"
                  onConfirm={() => {
                    setConfirming(null);
                    setState(clearDraw);
                  }}
                  onCancel={() => setConfirming(null)}
                />
              ) : (
                <button
                  className={styles.sampleButton}
                  onClick={() => setConfirming("clear-winners")}
                  type="button"
                >
                  Clear draw to edit entries
                </button>
              )}
            </div>
          ) : null}
          <fieldset className={styles.entryFieldset} disabled={locked}>
          <div className={styles.modeSelector} role="group" aria-label="Entry source">
            <button
              type="button"
              aria-pressed={state.entryMode === "numbers"}
              onClick={() => selectMode("numbers")}
            >
              Numbers
              <span>1 to N</span>
            </button>
            <button
              type="button"
              aria-pressed={state.entryMode === "manual"}
              onClick={() => selectMode("manual")}
            >
              Paste
              <span>One per line</span>
            </button>
            <button
              type="button"
              aria-pressed={state.entryMode === "csv"}
              onClick={() => selectMode("csv")}
            >
              CSV
              <span>Number + name</span>
            </button>
          </div>

          {state.entryMode === "csv" ? (
            <div className={styles.modePanel}>
              <div className={styles.fileMeta}>
                <span className={styles.fileBadge}>{sample ? "Demo" : "CSV"}</span>
                <div>
                  <strong>{sample ? "Sample entries" : state.fileName}</strong>
                  <span>
                    {sample
                      ? `${state.entries.length} sample names to preview the draw`
                      : `${state.entries.length} valid entries`}
                  </span>
                </div>
              </div>
              <input
                ref={fileInputRef}
                className={styles.fileInput}
                type="file"
                accept=".csv,text/csv"
                onChange={importCsv}
              />
              <div className={styles.importActions}>
                <button
                  className={styles.importButton}
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                >
                  Import CSV
                </button>
                <a
                  className={styles.sampleButton}
                  href="sample-entries.csv"
                  download
                >
                  Download sample
                </a>
              </div>
              <p className={styles.helperText}>
                {sample
                  ? "Import your CSV to replace the sample. Required: number. Optional: name."
                  : "Required: number. Optional: name."}
              </p>
            </div>
          ) : null}

          {state.entryMode === "manual" ? (
            <div className={styles.modePanel}>
              <label className={styles.textareaLabel} htmlFor="manual-entries">
                Entries
              </label>
              <textarea
                id="manual-entries"
                className={styles.entriesTextarea}
                value={state.manualText}
                onChange={updateManualEntries}
                placeholder={"Entry 1\nEntry 2\nEntry 3"}
              />
              <p className={styles.helperText}>
                Each non-empty line becomes one entry.
              </p>
            </div>
          ) : null}

          {state.entryMode === "numbers" ? (
            <div className={styles.modePanel}>
              <div className={styles.field}>
                <label htmlFor="number-total">Number of entries</label>
                <NumberStepper
                  id="number-total"
                  label="Number of entries"
                  value={state.numberTotal}
                  min={1}
                  max={MAX_NUMBER_ENTRIES}
                  onChange={updateNumberTotal}
                  onValidityChange={(invalid) => setFieldInvalid("entries", invalid)}
                />
              </div>
              {invalidFields.entries ? null : (
                <p className={styles.helperText}>
                  Creates the ordered entries 1 through {state.numberTotal}.
                </p>
              )}
            </div>
          ) : null}
          </fieldset>

          {state.error ? (
            <p className={styles.error} role="alert">
              {state.error}
            </p>
          ) : null}
          {!locked && tooManyWinners ? (
            <p className={styles.blockError} role="alert">
              {state.event.winnerCount} winners but only {state.entries.length}{" "}
              {state.entries.length === 1 ? "entry" : "entries"}. Lower the winners or add
              more entries to start.
            </p>
          ) : null}
          <div className={styles.configSummary}>
            <div>
              <span>Entries</span>
              <strong>{state.entries.length}</strong>
            </div>
            <div>
              <span>Winners</span>
              <strong>{state.event.winnerCount}</strong>
            </div>
          </div>
          <button
            className={styles.primaryButton}
            onClick={() => router.push("/draw")}
            type="button"
            disabled={!canStart}
          >
            {locked ? "Resume draw" : "Start draw"}
          </button>
        </div>
      </section>
    </main>
  );
}
