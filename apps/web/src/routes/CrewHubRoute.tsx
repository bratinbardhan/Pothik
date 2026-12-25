import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { CrewHubPage } from "@/features/crew-hub/CrewHubPage";
import { useRoomStore } from "@/store/useRoomStore";

export default function CrewHubRoute() {
  const { roomCode: routeRoomCode } = useParams<{ roomCode?: string }>();
  const [searchParams] = useSearchParams();
  const isGuestQuery = searchParams.get("guest") === "1";
  const hydrateFromRouteParam = useRoomStore(
    (state) => state.hydrateFromRouteParam
  );

  useEffect(() => {
    if (routeRoomCode) {
      hydrateFromRouteParam(routeRoomCode, isGuestQuery);
    }
  }, [routeRoomCode, isGuestQuery, hydrateFromRouteParam]);

  return <CrewHubPage />;
}
