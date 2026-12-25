import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PothikMotionProvider } from "@/design-system/motion";
import { useConnectivityStore } from "@/store/useConnectivityStore";
import { usePreferencesStore } from "@/store/usePreferencesStore";
import { useRoomStore } from "@/store/useRoomStore";
import { useTripStore } from "@/store/useTripStore";
import {
  getPendingOps,
  initOfflineStore,
  resetOfflineStoreForTests,
} from "@/sync/offlineStore";
import { resetSyncEngineForTests } from "@/sync/syncEngine";
import {
  filterHillPhrases,
  HILL_PHRASE_CATEGORIES,
  HILL_PHRASEBOOK_ENTRIES,
  PHRASE_LANGUAGES,
} from "../hillPhrasebookData";
import { HillPhrasebookPanel } from "../HillPhrasebookPanel";
import {
  celsiusToFahrenheit,
  computeHillLayeringPlan,
  fahrenheitToCelsius,
  feetToMeters,
  metersToFeet,
} from "../hillUtilitiesMath";
import { HillUtilitiesPanel } from "../HillUtilitiesPanel";
import { OfflineVaultPage } from "../OfflineVaultPage";
import {
  isSpeechPlaybackSupported,
  speakPhrase,
  type SpeechSynthesisLike,
} from "../speechHelper";

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;

  constructor(text = "") {
    this.text = text;
  }
}

function renderVault() {
  return render(
    <PothikMotionProvider reducedMotion="always">
      <MemoryRouter initialEntries={["/vault"]}>
        <OfflineVaultPage />
      </MemoryRouter>
    </PothikMotionProvider>
  );
}

let savedSpeechSynthesis: PropertyDescriptor | undefined;

beforeEach(async () => {
  savedSpeechSynthesis = Object.getOwnPropertyDescriptor(
    window,
    "speechSynthesis"
  );
  window.localStorage.clear();
  await resetOfflineStoreForTests();
  await initOfflineStore({ forceMemoryFallback: true });
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (savedSpeechSynthesis) {
    Object.defineProperty(window, "speechSynthesis", savedSpeechSynthesis);
  } else {
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
  }
  window.localStorage.clear();
  await resetOfflineStoreForTests();
  resetSyncEngineForTests();
  useTripStore.getState().reset();
  useConnectivityStore.getState().reset();
  useRoomStore.getState().reset();
  usePreferencesStore.getState().reset();
  delete document.documentElement.dataset.trailMode;
  delete document.documentElement.dataset.highContrast;
});

describe("Offline Hill Phrasebook (F31) & Regional Hill Utilities (7B)", () => {
  it("mirrors all 30 verified phrases across 5 categories with zero emojis or rupee glyphs", () => {
    expect(HILL_PHRASEBOOK_ENTRIES).toHaveLength(30);
    expect(HILL_PHRASE_CATEGORIES).toHaveLength(5);

    const categoryIds = HILL_PHRASE_CATEGORIES.map((c) => c.id);
    expect(categoryIds).toEqual([
      "cab_and_transport",
      "stay_and_homestay",
      "food_and_diet",
      "road_and_weather",
      "medical_and_emergency",
    ]);

    for (const entry of HILL_PHRASEBOOK_ENTRIES) {
      expect(entry.english.trim().length).toBeGreaterThan(0);
      expect(EMOJI_PATTERN.test(entry.english)).toBe(false);
      expect(entry.english.includes("\u20b9")).toBe(false);

      for (const lang of PHRASE_LANGUAGES) {
        const tr = entry.translations[lang.id];
        expect(tr.phonetic.trim().length).toBeGreaterThan(0);
        expect(tr.script.trim().length).toBeGreaterThan(0);
        expect(tr.contextNote.trim().length).toBeGreaterThan(0);
        expect(tr.speechLocale).toBe(lang.speechLocale);
        expect(EMOJI_PATTERN.test(tr.phonetic)).toBe(false);
        expect(EMOJI_PATTERN.test(tr.contextNote)).toBe(false);
        expect(tr.phonetic.includes("\u20b9")).toBe(false);
      }
    }
  });

  it("filters phrases accurately by category and case-insensitive English or phonetic search", () => {
    const medical = filterHillPhrases(HILL_PHRASEBOOK_ENTRIES, {
      category: "medical_and_emergency",
    });
    expect(medical).toHaveLength(6);

    const hospital = filterHillPhrases(HILL_PHRASEBOOK_ENTRIES, {
      query: "HOSPITAL",
    });
    expect(hospital.some((item) => item.id === "med_nearest_hospital")).toBe(
      true
    );

    const farePhonetic = filterHillPhrases(HILL_PHRASEBOOK_ENTRIES, {
      category: "cab_and_transport",
      query: "bhada",
    });
    expect(farePhonetic.map((item) => item.id)).toEqual(["cab_fare_to_hub"]);
  });

  it("speaks via injected speechSynthesis, pauses in Trail Mode, and degrades when unsupported", () => {
    const spokenUtterances: FakeUtterance[] = [];
    const synth: SpeechSynthesisLike = {
      cancel: vi.fn(),
      speak: vi.fn((utt: SpeechSynthesisUtterance) => {
        spokenUtterances.push(utt as unknown as FakeUtterance);
      }),
    };
    const deps = {
      speechSynthesis: synth,
      UtteranceCtor:
        FakeUtterance as unknown as new (
          text?: string
        ) => SpeechSynthesisUtterance,
    };

    expect(isSpeechPlaybackSupported(deps)).toBe(true);
    const okResult = speakPhrase("Rangpo samma kati bhada lagchha?", "ne-NP", {
      trailMode: false,
      deps,
    });
    expect(okResult.spoken).toBe(true);
    expect(okResult.reason).toBe("ok");
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(spokenUtterances[0]?.lang).toBe("ne-NP");
    expect(spokenUtterances[0]?.rate).toBe(0.92);

    const paused = speakPhrase("Test", "ne-NP", { trailMode: true, deps });
    expect(paused.spoken).toBe(false);
    expect(paused.reason).toBe("trail_mode");
    expect(synth.speak).toHaveBeenCalledTimes(1);

    expect(isSpeechPlaybackSupported({ speechSynthesis: null })).toBe(false);
    const unsupported = speakPhrase("Test", "ne-NP", {
      deps: { speechSynthesis: null },
    });
    expect(unsupported.spoken).toBe(false);
    expect(unsupported.reason).toBe("unsupported");
  });

  it("computes freezing, monsoon, and senior layering plans deterministically", () => {
    const gurudongmar = computeHillLayeringPlan({
      destination: "Gurudongmar",
      travelMonth: 12,
      profile: "Youth",
    });
    expect(gurudongmar.elevationM).toBe(5430);
    expect(gurudongmar.seasonTag).toBe("Winter Cold");
    expect(gurudongmar.coldTier).toBe("freezing");
    expect(gurudongmar.nightTempC).toBeLessThan(0);
    expect(
      gurudongmar.essentials.some((item) => item.includes("Thermal base layers"))
    ).toBe(true);
    expect(
      gurudongmar.essentials.some((item) => item.includes("Electrolyte"))
    ).toBe(true);

    const darjeelingMonsoon = computeHillLayeringPlan({
      destination: "Darjeeling",
      travelMonth: 7,
      profile: "Family",
    });
    expect(darjeelingMonsoon.elevationM).toBe(2042);
    expect(darjeelingMonsoon.seasonTag).toBe("Monsoon Rain");
    expect(
      darjeelingMonsoon.essentials.some((item) =>
        item.includes("Waterproof rain poncho")
      )
    ).toBe(true);
    expect(
      darjeelingMonsoon.essentials.some((item) =>
        item.includes("motion-relief")
      )
    ).toBe(true);

    const seniorLachung = computeHillLayeringPlan({
      destination: "Lachung",
      travelMonth: 12,
      profile: "Seniors",
    });
    expect(seniorLachung.elevationM).toBe(2700);
    expect(
      seniorLachung.essentials.some((item) =>
        item.includes("Non-slip walking poles")
      )
    ).toBe(true);
  });

  it("converts elevation and temperature units accurately and guards non-finite values", () => {
    expect(metersToFeet(2700)).toBe(8858);
    expect(feetToMeters(8858)).toBe(2700);
    expect(celsiusToFahrenheit(0)).toBe(32);
    expect(celsiusToFahrenheit(100)).toBe(212);
    expect(celsiusToFahrenheit(-10)).toBe(14);
    expect(fahrenheitToCelsius(32)).toBe(0);

    expect(metersToFeet(Number.NaN)).toBe(0);
    expect(feetToMeters(Number.POSITIVE_INFINITY)).toBe(0);
    expect(celsiusToFahrenheit(Number.POSITIVE_INFINITY)).toBe(0);
    expect(fahrenheitToCelsius(Number.NaN)).toBe(0);
  });

  it("renders Works Offline badge, filters by category and search, and resets empty results", () => {
    render(<HillPhrasebookPanel />);

    expect(screen.getByText("Works Offline")).toBeInTheDocument();
    expect(
      screen.getByTestId("phrase-card-cab_fare_to_hub")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("phrase-cat-medical_and_emergency"));
    expect(
      screen.queryByTestId("phrase-card-cab_fare_to_hub")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("phrase-card-med_need_help")).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("phrasebook-search-input"), {
      target: { value: "zzz-no-match" },
    });
    expect(screen.getByText("No matching phrases")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("phrasebook-reset-btn"));
    expect(
      screen.getByTestId("phrase-card-cab_fare_to_hub")
    ).toBeInTheDocument();
  });

  it("switches language focus between Nepali, Bengali, and Hindi immediately", () => {
    render(<HillPhrasebookPanel />);

    expect(screen.getByTestId("phrase-primary-cab_fare_to_hub")).toHaveTextContent(
      "Rangpo samma kati bhada lagchha?"
    );

    fireEvent.click(screen.getByTestId("phrase-lang-bengali"));
    expect(screen.getByTestId("phrase-primary-cab_fare_to_hub")).toHaveTextContent(
      "Rangpo porjonto bhara koto?"
    );

    fireEvent.click(screen.getByTestId("phrase-lang-hindi"));
    expect(screen.getByTestId("phrase-primary-cab_fare_to_hub")).toHaveTextContent(
      "Rangpo tak kitna kiraya lagega?"
    );
  });

  it("opens and closes the high-contrast Show Card display for drivers and locals", () => {
    render(<HillPhrasebookPanel />);

    expect(screen.queryByTestId("phrase-show-card")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("show-phrase-cab_fare_to_hub"));
    const card = screen.getByTestId("phrase-show-card");
    expect(card).toHaveTextContent("Rangpo samma kati bhada lagchha?");
    expect(card).toHaveTextContent("How much is the fare up to Rangpo?");

    fireEvent.click(screen.getByTestId("close-phrase-card-btn"));
    expect(screen.queryByTestId("phrase-show-card")).not.toBeInTheDocument();
  });

  it("pauses voice playback in Trail Mode and copies formatted phrase text cleanly", async () => {
    const speakSpy = vi.fn();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: { cancel: vi.fn(), speak: speakSpy },
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    usePreferencesStore.getState().setTrailMode(true);
    render(<HillPhrasebookPanel />);

    fireEvent.click(screen.getByTestId("listen-phrase-cab_fare_to_hub"));
    expect(
      screen.getByText(
        "Voice playback pauses in Battery-Saver Trail Mode. Use the large phonetic card instead."
      )
    ).toBeInTheDocument();
    expect(speakSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("copy-phrase-cab_fare_to_hub"));
    expect(await screen.findByText("Phrase copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(
      "How much is the fare up to Rangpo? — Rangpo samma kati bhada lagchha?"
    );
  });

  it("reflects active useTripStore destination elevation and cold layering essentials", () => {
    useTripStore.getState().setTripParams({
      destination: "Lachung",
      travelMonth: 12,
      profile: "Youth",
    });

    render(<HillUtilitiesPanel />);

    const panel = screen.getByTestId("hill-utilities-panel");
    expect(panel).toHaveTextContent("2,700");
    expect(panel).toHaveTextContent("8,858 ft");
    expect(panel).toHaveTextContent("Winter Cold");
    expect(panel).toHaveTextContent("Thermal base layers (top and bottom)");
  });

  it("updates INR visual conversions and m <-> ft / C <-> F unit converters live", () => {
    render(<HillUtilitiesPanel />);

    fireEvent.change(screen.getByTestId("inr-converter-input"), {
      target: { value: "2500" },
    });
    expect(screen.getByTestId("inr-converted-USD")).toHaveTextContent(
      "USD 30.00"
    );
    expect(screen.getByTestId("inr-converted-NPR")).toHaveTextContent(
      "NPR 4,000"
    );
    expect(screen.getByTestId("inr-converted-BTN")).toHaveTextContent(
      "BTN 2,500"
    );

    fireEvent.change(screen.getByTestId("meters-converter-input"), {
      target: { value: "3636" },
    });
    expect(screen.getByTestId("feet-converter-input")).toHaveValue(11929);

    fireEvent.change(screen.getByTestId("celsius-converter-input"), {
      target: { value: "-5" },
    });
    expect(screen.getByTestId("fahrenheit-converter-input")).toHaveValue(23);
  });

  it("pushes recommended layering gear to active Crew Checklist via dynamic syncEngine import", async () => {
    useTripStore.getState().setTripParams({
      destination: "Lachung",
      travelMonth: 12,
      profile: "Seniors",
    });
    useRoomStore.getState().hydrateFromRouteParam("GTK-5501");

    renderVault();

    expect(
      screen.getByRole("heading", { name: "Dead-Zone Capsule & Hill Utilities" })
    ).toBeInTheDocument();
    expect(screen.getByTestId("field-dossier-card")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("push-gear-to-crew-btn"));

    expect(
      await screen.findByText("Gear items added to Crew Checklist")
    ).toBeInTheDocument();

    await waitFor(async () => {
      const pendingOps = await getPendingOps({ roomCode: "GTK-5501" });
      expect(pendingOps.length).toBeGreaterThan(0);
      expect(pendingOps.every((op) => op.op_type === "CHECKLIST_ADD")).toBe(
        true
      );
    });

    expect(Object.keys(useRoomStore.getState().checklist).length).toBeGreaterThan(
      0
    );
  });
});
