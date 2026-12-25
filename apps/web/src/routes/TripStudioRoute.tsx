import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { TripStudioPage } from "@/features/trip-studio/TripStudioPage";
import { useTripStore } from "@/store/useTripStore";
import { buildPlanSearchParams } from "@/utils/urlSync";

export default function TripStudioRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.toString();

  const origin = useTripStore((state) => state.origin);
  const destination = useTripStore((state) => state.destination);
  const days = useTripStore((state) => state.days);
  const travelers = useTripStore((state) => state.travelers);
  const budgetInr = useTripStore((state) => state.budgetInr);
  const profile = useTripStore((state) => state.profile);
  const travelMonth = useTripStore((state) => state.travelMonth);
  const departureHour = useTripStore((state) => state.departureHour);
  const hydrateFromUrlSearch = useTripStore(
    (state) => state.hydrateFromUrlSearch
  );

  const storeQuery = buildPlanSearchParams({
    origin,
    destination,
    days,
    travelers,
    budgetInr,
    profile,
    travelMonth,
    departureHour,
  });

  const lastSeenUrlRef = useRef<string>("");
  const lastSeenStoreRef = useRef<string>(storeQuery);
  const didJustHydrateRef = useRef<boolean>(false);

  useEffect(() => {
    if (searchKey.length > 0 && searchKey !== lastSeenUrlRef.current) {
      lastSeenUrlRef.current = searchKey;
      didJustHydrateRef.current = true;
      hydrateFromUrlSearch(searchKey);
    }
  }, [searchKey, hydrateFromUrlSearch]);

  useEffect(() => {
    if (storeQuery === lastSeenStoreRef.current) {
      return;
    }

    lastSeenStoreRef.current = storeQuery;

    if (didJustHydrateRef.current) {
      didJustHydrateRef.current = false;
      return;
    }

    if (storeQuery !== searchKey) {
      lastSeenUrlRef.current = storeQuery;
      setSearchParams(storeQuery, { replace: true });
    }
  }, [storeQuery, searchKey, setSearchParams]);

  return <TripStudioPage />;
}
