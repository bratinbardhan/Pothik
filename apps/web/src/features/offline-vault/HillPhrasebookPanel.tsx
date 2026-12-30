import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Maximize2,
  Search,
  Volume2,
  X,
} from "lucide-react";
import { ActionButton } from "@/design-system/ActionButton";
import { EditorialCard } from "@/design-system/EditorialCard";
import { EmptyState } from "@/design-system/EmptyState";
import { triggerLightTick } from "@/design-system/haptics";
import { SectionHeader } from "@/design-system/SectionHeader";
import { StatusBadge } from "@/design-system/StatusBadge";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { cn } from "@/utils/cn";
import {
  filterHillPhrases,
  HILL_PHRASE_CATEGORIES,
  HILL_PHRASEBOOK_ENTRIES,
  PHRASE_LANGUAGES,
  type PhraseCategoryId,
  type PhraseLanguageId,
} from "./hillPhrasebookData";
import { speakPhrase, stopSpeechPlayback } from "./speechHelper";

interface PhraseFeedback {
  phraseId: string;
  text: string;
  tone: "verified" | "advisory" | "neutral";
}

export function HillPhrasebookPanel() {
  const trailMode = usePreferencesStore((state) => state.trailMode);
  const highContrast = usePreferencesStore((state) => state.highContrast);

  const [activeCategory, setActiveCategory] = useState<"all" | PhraseCategoryId>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeLanguage, setActiveLanguage] =
    useState<PhraseLanguageId>("nepali");
  const [showCardPhraseId, setShowCardPhraseId] = useState<string | null>(null);
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<PhraseFeedback | null>(null);

  useEffect(() => {
    return () => {
      stopSpeechPlayback();
    };
  }, []);

  const filteredPhrases = useMemo(
    () =>
      filterHillPhrases(HILL_PHRASEBOOK_ENTRIES, {
        category: activeCategory,
        query: searchQuery,
      }),
    [activeCategory, searchQuery]
  );

  const activeLanguageMeta = useMemo(
    () =>
      PHRASE_LANGUAGES.find((item) => item.id === activeLanguage) ??
      PHRASE_LANGUAGES[0],
    [activeLanguage]
  );

  const secondaryLanguages = useMemo(
    () => PHRASE_LANGUAGES.filter((item) => item.id !== activeLanguage),
    [activeLanguage]
  );

  const showCardPhrase = useMemo(
    () =>
      showCardPhraseId
        ? (HILL_PHRASEBOOK_ENTRIES.find(
            (entry) => entry.id === showCardPhraseId
          ) ?? null)
        : null,
    [showCardPhraseId]
  );

  const handleCategoryChange = (nextCategory: "all" | PhraseCategoryId): void => {
    void triggerLightTick();
    setActiveCategory(nextCategory);
  };

  const handleLanguageChange = (nextLanguage: PhraseLanguageId): void => {
    void triggerLightTick();
    setActiveLanguage(nextLanguage);
    setFeedback(null);
  };

  const handleResetFilters = (): void => {
    void triggerLightTick();
    setActiveCategory("all");
    setSearchQuery("");
  };

  const handleListen = (
    phraseId: string,
    phonetic: string,
    locale: string
  ): void => {
    void triggerLightTick();
    const result = speakPhrase(phonetic, locale, { trailMode });
    setFeedback({
      phraseId,
      text: result.message,
      tone:
        result.reason === "ok"
          ? "verified"
          : result.reason === "trail_mode"
            ? "advisory"
            : "neutral",
    });
  };

  const handleShowCard = (phraseId: string): void => {
    void triggerLightTick();
    setShowCardPhraseId(phraseId);
  };

  const handleCloseCard = (): void => {
    void triggerLightTick();
    setShowCardPhraseId(null);
  };

  const handleCopy = async (
    phraseId: string,
    english: string,
    phonetic: string
  ): Promise<void> => {
    void triggerLightTick();
    const text = `${english} — ${phonetic}`;
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(text);
        setCopiedPhraseId(phraseId);
        setFeedback({
          phraseId,
          text: "Phrase copied",
          tone: "verified",
        });
        return;
      }
      setFeedback({
        phraseId,
        text: "Copy is unavailable here. Use Show Card instead.",
        tone: "neutral",
      });
    } catch {
      setFeedback({
        phraseId,
        text: "Could not copy phrase right now.",
        tone: "neutral",
      });
    }
  };

  return (
    <EditorialCard
      as="section"
      tone="canvas"
      padding="md"
      data-testid="hill-phrasebook-panel"
      aria-label="Offline Hill Phrasebook"
      className="space-y-4"
    >
      <SectionHeader
        as="h2"
        eyebrow="Offline Field Language"
        title="Hill Phrasebook"
        subtitle="Verified Nepali, Bengali, and Hindi phrases for drivers, homestays, checkposts, and emergencies, available offline."
        action={
          <StatusBadge tone="verified" size="sm">
            Works Offline
          </StatusBadge>
        }
      />

      {showCardPhrase ? (
        <div
          data-testid="phrase-show-card"
          role="region"
          aria-label="High-contrast phrase card for driver or local"
          className="rounded-xl border-2 border-[#132625] bg-[#FFFFFF] p-5 text-[#132625]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#3B5250]">
                {`Show to Driver or Local · ${activeLanguageMeta?.label ?? "Nepali"}`}
              </p>
              <p className="text-sm font-medium text-[#3B5250]">
                {showCardPhrase.english}
              </p>
            </div>
            <ActionButton
              variant="secondary"
              data-testid="close-phrase-card-btn"
              onClick={handleCloseCard}
              leftIcon={<X className="h-4 w-4" strokeWidth={1.75} />}
            >
              Close Card
            </ActionButton>
          </div>

          <p className="mt-4 font-display text-2xl font-semibold leading-snug text-[#132625] sm:text-3xl">
            {showCardPhrase.translations[activeLanguage].script}
          </p>

          <div className="mt-3 border-t border-[#132625]/15 pt-2.5 space-y-1">
            <p className="font-mono text-xs uppercase tracking-wider text-[#3B5250]">
              Pronunciation Guide
            </p>
            <p className="text-base font-semibold text-[#1B5E3F] sm:text-lg">
              {showCardPhrase.translations[activeLanguage].phonetic}
            </p>
            <p className="text-xs leading-relaxed text-[#3B5250]">
              {showCardPhrase.translations[activeLanguage].contextNote}
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#3B5250]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="phrasebook-search-input"
              aria-label="Search hill phrases"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search phrases (e.g., hospital, fare, stop, vegetarian)"
              className={cn(
                "min-h-[44px] w-full rounded-xl border bg-[var(--pothik-surface)] py-2 pr-3 pl-9 text-base text-[#132625] placeholder:text-[#3B5250]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F] sm:text-sm",
                highContrast
                  ? "border-[#132625]"
                  : "border-[color:var(--pothik-hairline)]"
              )}
            />
          </div>

          <div
            role="group"
            aria-label="Phrasebook language focus"
            className={cn(
              "inline-flex shrink-0 flex-wrap gap-1 rounded-xl border p-1",
              highContrast
                ? "border-[#132625] bg-[#FFFFFF]"
                : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]"
            )}
          >
            {PHRASE_LANGUAGES.map((lang) => {
              const selected = activeLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  data-testid={`phrase-lang-${lang.id}`}
                  aria-pressed={selected}
                  onClick={() => handleLanguageChange(lang.id)}
                  className={cn(
                    "inline-flex min-h-[44px] items-center justify-center rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                    selected
                      ? highContrast
                        ? "border-[#1B5E3F] bg-[#1B5E3F] text-[#FBF9F4]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)] text-[#132625] shadow-[var(--pothik-shadow-editorial)]"
                      : "border-transparent bg-transparent text-[#3B5250] hover:text-[#132625]"
                  )}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="group"
          aria-label="Phrasebook categories"
          className="flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          <button
            type="button"
            data-testid="phrase-cat-all"
            aria-pressed={activeCategory === "all"}
            onClick={() => handleCategoryChange("all")}
            className={cn(
              "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
              activeCategory === "all"
                ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                : highContrast
                  ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                  : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#3B5250] hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625]"
            )}
          >
            {`All (${HILL_PHRASEBOOK_ENTRIES.length})`}
          </button>

          {HILL_PHRASE_CATEGORIES.map((category) => {
            const selected = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                data-testid={`phrase-cat-${category.id}`}
                aria-pressed={selected}
                onClick={() => handleCategoryChange(category.id)}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                  selected
                    ? "border-[#132625] bg-[#132625] text-[#FBF9F4]"
                    : highContrast
                      ? "border-[#132625] bg-[#FFFFFF] text-[#132625] hover:bg-[#F1ECE1]"
                      : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)] text-[#3B5250] hover:border-[color:var(--pothik-hairline-strong)] hover:text-[#132625]"
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredPhrases.length === 0 ? (
        <EmptyState
          title="No matching phrases"
          description="No offline phrases matched your search or category filter. Clear filters to view all 30 regional phrases."
          action={
            <ActionButton
              variant="secondary"
              data-testid="phrasebook-reset-btn"
              onClick={handleResetFilters}
            >
              Reset Filters
            </ActionButton>
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="font-mono-num text-xs text-[#3B5250]">
            {`Showing ${filteredPhrases.length} of ${HILL_PHRASEBOOK_ENTRIES.length} verified phrases · ${activeLanguageMeta?.label ?? "Nepali"} highlighted`}
          </p>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredPhrases.map((phrase) => {
              const primary = phrase.translations[activeLanguage];
              const phraseFeedback =
                feedback && feedback.phraseId === phrase.id ? feedback : null;
              const isCopied = copiedPhraseId === phrase.id;

              return (
                <li key={phrase.id} className="min-w-0">
                  <article
                    data-testid={`phrase-card-${phrase.id}`}
                    className={cn(
                      "flex h-full min-w-0 flex-col justify-between gap-3 rounded-xl border p-3.5 print:border-[#132625] print:bg-[#FFFFFF]",
                      highContrast
                        ? "border-[#132625] bg-[#FFFFFF]"
                        : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-surface)]",
                      phrase.urgent &&
                        (highContrast
                          ? "border-l-[3px] border-l-[#132625]"
                          : "border-l-[3px] border-l-[#B83227]")
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 font-display text-base font-semibold leading-snug text-[#132625]">
                          {phrase.english}
                        </p>
                        <StatusBadge
                          tone={phrase.urgent ? "alert" : "neutral"}
                          size="sm"
                        >
                          {phrase.urgent ? "Urgent" : phrase.categoryLabel}
                        </StatusBadge>
                      </div>

                      <div
                        className={cn(
                          "space-y-1 rounded-lg border p-2.5",
                          highContrast
                            ? "border-[#132625] bg-[#FFFFFF]"
                            : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/65"
                        )}
                      >
                        <p className="font-mono text-[11px] uppercase tracking-wider text-[#1B5E3F]">
                          {activeLanguageMeta?.label ?? "Nepali"}
                        </p>
                        <p
                          data-testid={`phrase-primary-${phrase.id}`}
                          className="text-sm font-semibold leading-snug text-[#132625]"
                        >
                          {primary.phonetic}
                        </p>
                        <p className="text-xs leading-relaxed text-[#3B5250]">
                          {primary.contextNote}
                        </p>
                      </div>

                      <div className="space-y-0.5 text-xs text-[#3B5250]">
                        {secondaryLanguages.map((lang) => (
                          <p key={lang.id} className="leading-snug">
                            <span className="font-medium text-[#132625]">
                              {`${lang.label}: `}
                            </span>
                            <span>{phrase.translations[lang.id].phonetic}</span>
                          </p>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-testid={`listen-phrase-${phrase.id}`}
                          onClick={() =>
                            handleListen(
                              phrase.id,
                              primary.phonetic,
                              primary.speechLocale
                            )
                          }
                          className={cn(
                            "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium text-[#132625] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                            highContrast
                              ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#F1ECE1]"
                              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/70 hover:bg-[var(--pothik-surface)]"
                          )}
                        >
                          <Volume2
                            className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Listen</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`show-phrase-${phrase.id}`}
                          onClick={() => handleShowCard(phrase.id)}
                          className={cn(
                            "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium text-[#132625] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                            highContrast
                              ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#F1ECE1]"
                              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/70 hover:bg-[var(--pothik-surface)]"
                          )}
                        >
                          <Maximize2
                            className="h-3.5 w-3.5 shrink-0 text-[#132625]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Show Card</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`copy-phrase-${phrase.id}`}
                          onClick={() => {
                            void handleCopy(
                              phrase.id,
                              phrase.english,
                              primary.phonetic
                            );
                          }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium text-[#132625] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3F]",
                            highContrast
                              ? "border-[#132625] bg-[#FFFFFF] hover:bg-[#F1ECE1]"
                              : "border-[color:var(--pothik-hairline)] bg-[var(--pothik-paper)]/70 hover:bg-[var(--pothik-surface)]"
                          )}
                        >
                          {isCopied ? (
                            <Check
                              className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy
                              className="h-3.5 w-3.5 shrink-0 text-[#3B5250]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          )}
                          <span>{isCopied ? "Copied" : "Copy"}</span>
                        </button>
                      </div>

                      {phraseFeedback ? (
                        <p
                          role="status"
                          className={cn(
                            "text-xs font-medium leading-snug",
                            phraseFeedback.tone === "advisory"
                              ? "text-[#9A5B10]"
                              : phraseFeedback.tone === "verified"
                                ? "text-[#1B5E3F]"
                                : "text-[#3B5250]"
                          )}
                        >
                          {phraseFeedback.text}
                        </p>
                      ) : null}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </EditorialCard>
  );
}
