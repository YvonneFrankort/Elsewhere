import { useCallback, useEffect, useRef, useState } from "react";
import React from "react";
import mapboxgl from "mapbox-gl";

import "../map/info/ui/desktop/desktop-ui.css";
import "../styles/map-location-ping.css";

import { MAPBOX_TOKEN } from "../lib/mapbox";

import { useBaseMapInitialize } from "../map/hooks/base/useBaseMapInitialize";
import { useBaseMapStyle } from "../map/hooks/base/useBaseMapStyle";
import { useBaseMapCamera } from "../map/hooks/base/useBaseMapCamera";
import { useBaseMapEvents } from "../map/hooks/base/useBaseMapEvents";

import { StyleManager } from "../map/core/style/StyleManager";

import InfoMapControls from "../map/info/ui/desktop/MapDesktopControls";
import InfoMapMobile from "../map/info/ui/mobile/MapMobileMenu";

import { usePlacesLayer } from "../map/info/layers/places/usePlacesLayer";
import { useInfoMapData } from "../map/info/state/useInfoMapData";
import type { PlaceItem } from "../map/info/data/placeCategories";
import { useInitPlacesLayer } from "../map/info/layers/places/initPlacesLayer";
import { useSearchLayer } from "../map/info/layers/search/SearchLayer";

import { usePlacesStore } from "../map/info/state/usePlacesStore";
import { useInfoMapUI } from "../map/info/state/useInfoMapUI";
import { useCategoryState } from "../map/info/state/useCategoryState";

import PlaceDetailsPopup from "../map/info/data/components/PlaceDetailsPopup";

interface InfoMapShellProps {
  onOpenMemoryMap: () => void;
  isConnected: boolean;
  email: string | undefined;
  onConnectAccount: () => void;
  onDisconnectAccount: () => void;
}

function InfoMapShell({
  onOpenMemoryMap,
  isConnected,
  email,
  onConnectAccount,
  onDisconnectAccount,
}: InfoMapShellProps) {

  const places = usePlacesStore((s) => s.places);
  const selectedItemId = useInfoMapUI((s) => s.selectedItemId);
  const setSelectedItem = useInfoMapUI((s) => s.setSelectedItem);
  const activeCategories = useCategoryState((s) => s.activeCategories);
  const { loadPlacesForItem } = useInfoMapData();

  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const styleManagerRef = useRef<StyleManager | null>(null);
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);

  const [style, setStyle] = useState("mapbox://styles/mapbox/streets-v12");
  const [query, setQuery] = useState("");

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  // ⭐ NEW: search result state for useSearchLayer
  const [searchResult, setSearchResult] = useState<{
    id?: string;
    name?: string;
    latitude: number;
    longitude: number;
  } | null>(null);


  // ⭐ DERIVE selectedPlace FROM places + selectedItemId
  const selectedPlace =
    places.find((f) => f.properties?.id === selectedItemId) || null;

  console.log(
    "💻 SELECTED PLACE",
    selectedPlace?.properties?.name
  );

  console.log("DESKTOP RENDER", selectedPlace?.properties?.name);

  function selectPlace(feature: any | null) {
    console.log(
      "MARKER COORDS",
      feature.geometry?.coordinates
    );
    const id = feature?.properties?.id ?? null;
    setSelectedItem(id);
  }

  const [mapReady, setMapReady] = useState(false);

  const handleMapReady = useCallback((map: mapboxgl.Map) => {
    console.log("🗺️ Map is ready");
    setMapReady(true);
  }, []);

  // -------------------------------------------------------
  // WINDOW RESIZE
  // -------------------------------------------------------
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // -------------------------------------------------------
  // PAGE CLASS
  // -------------------------------------------------------
  useEffect(() => {
    document.body.classList.add("map-page");
    document.documentElement.classList.add("map-page");
    return () => {
      document.body.classList.remove("map-page");
      document.documentElement.classList.remove("map-page");
    };
  }, []);

  // -------------------------------------------------------
  // MAP INITIALIZATION
  // -------------------------------------------------------
  useBaseMapInitialize(
    mapContainer,
    mapRef,
    styleManagerRef,
    style,
    handleMapReady
  );
  useBaseMapStyle(mapRef, styleManagerRef, style);

  const [locationReady, setLocationReady] = useState(false);

  // ⭐ CREATE INFO PLACES LAYER
  useInitPlacesLayer(mapRef, selectPlace);

  // ⭐ CREATE SEARCH LAYER
  //useSearchLayer(mapRef, searchResult);

  // ⭐ UPDATE INFO PLACES LAYER
  usePlacesLayer(mapRef, places, selectPlace);

  const { flyTo } = useBaseMapCamera(mapRef);
  useBaseMapEvents(mapRef);

  const [popupPos, setPopupPos] = useState({ x: 0, y: 0 });

  // -------------------------------------------------------
  // FLY TO SELECTED PLACE
  // -------------------------------------------------------
  useEffect(() => {
    if (!selectedPlace || !mapRef.current) return;

    if (
      selectedPlace.geometry?.type === "Point" &&
      Array.isArray(selectedPlace.geometry.coordinates)
    ) {
      const coords = selectedPlace.geometry.coordinates as [number, number];
      //flyTo(coords, 14);
    }
  }, [selectedPlace, flyTo]);

  // -------------------------------------------------------
  // MOBILE AUTO-LOCATE
  // -------------------------------------------------------

  // -------------------------------------------------------
  // INITIAL LOCATION — RUN AFTER MAP IS READY
  // -------------------------------------------------------
  useEffect(() => {
    if (!mapReady) return;

    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;

    const useFallback = () => {
      if (cancelled) return;

      console.log("📍 Using fallback map location");
      setLocationReady(true);
    };

    if (!navigator.geolocation) {
      console.warn("Geolocation is not supported");
      useFallback();
      return;
    }

    console.log("📍 Requesting initial user location");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled || mapRef.current !== map) return;

        const { longitude, latitude } = pos.coords;

        if (userMarkerRef.current) {
          userMarkerRef.current.remove();
        }

        const el = document.createElement("div");
        el.className = "pulse-marker";

        userMarkerRef.current = new mapboxgl.Marker({ element: el })
          .setLngLat([longitude, latitude])
          .addTo(map);

        map.jumpTo({
          center: [longitude, latitude],
          zoom: 16,
          pitch: 50,
        });

        console.log("📍 Initial location obtained:", {
          latitude,
          longitude,
        });

        setLocationReady(true);
      },
      (err) => {
        console.warn("📍 Location unavailable; using fallback:", err);
        useFallback();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );

    return () => {
      cancelled = true;
    };
  }, [mapReady]);

  // -------------------------------------------------------
  // SEARCH HANDLER
  // -------------------------------------------------------
  async function handleSearch() {
    if (!mapRef.current || !query.trim()) return;

    const parts = query.split(/[\s,]+/).map((p) => p.trim());

    // Direct coordinate search
    if (parts.length === 2 && !isNaN(+parts[0]) && !isNaN(+parts[1])) {
      const lng = +parts[0];
      const lat = +parts[1];

      setSearchResult({
        latitude: lat,
        longitude: lng,
        name: "Coordinates"
      });

      flyTo([lng, lat], 60);
      setQuery("");
      return;
    }

    // Geocoding search
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
      query
    )}.json?access_token=${MAPBOX_TOKEN}`;

    const res = await fetch(url);
    const data = await res.json();

    if (data.features?.length) {
      const [lng, lat] = data.features[0].center;

      setSearchResult({
        id: data.features[0].id,
        name: data.features[0].place_name,
        latitude: lat,
        longitude: lng
      });

      flyTo([lng, lat], 12);
      setQuery("");
    }
  }

  // -------------------------------------------------------
  // LOCATE ME
  // -------------------------------------------------------
  function handleLocateMe() {
    if (!mapRef.current || !mapRef.current.loaded()) return;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude, latitude } = pos.coords;

        if (userMarkerRef.current) userMarkerRef.current.remove();

        const el = document.createElement("div");
        el.className = "pulse-marker";

        userMarkerRef.current = new mapboxgl.Marker({ element: el })
          .setLngLat([longitude, latitude])
          .addTo(mapRef.current!);

        mapRef.current!.easeTo({
          center: [longitude, latitude],
          zoom: 16,
          pitch: 50,
          duration: 800
        });

        setTimeout(() => {
          mapRef.current?.dragPan.enable();
          mapRef.current?.touchZoomRotate.enableRotation();
        }, 900);
      },
      (err) => console.error("GEO ERROR", err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  // -------------------------------------------------------
  // CATEGORY HANDLER
  // -------------------------------------------------------

  // -------------------------------------------------------
  // CATEGORY LOADING — WAIT FOR INITIAL LOCATION
  // -------------------------------------------------------
  useEffect(() => {
    if (!mapReady || !locationReady || !mapRef.current) return;

    if (activeCategories.length === 0) {
      const src = mapRef.current.getSource(
        "info-places"
      ) as mapboxgl.GeoJSONSource;

      if (src) {
        src.setData({
          type: "FeatureCollection",
          features: [],
        });
      }

      return;
    }

    console.log("📦 Loading places after initial location");

    loadPlacesForItem(mapRef.current);
  }, [mapReady, locationReady, activeCategories]);

  useEffect(() => {
    if (!selectedPlace || !mapRef.current) return;

    if (selectedPlace.geometry.type !== "Point") return;

    const [lng, lat] = selectedPlace.geometry.coordinates;
    const position = mapRef.current.project([lng, lat]);

    setPopupPos({
      x: position.x,
      y: position.y,
    });
  }, [selectedPlace]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlace) return;

    const updatePopupPosition = () => {
      if (selectedPlace.geometry.type !== "Point") return;

      const [lng, lat] = selectedPlace.geometry.coordinates;
      const position = map.project([lng, lat]);

      setPopupPos({
        x: position.x,
        y: position.y,
      });
    };

    updatePopupPosition();

    map.on("move", updatePopupPosition);
    map.on("resize", updatePopupPosition);

    return () => {
      map.off("move", updatePopupPosition);
      map.off("resize", updatePopupPosition);
    };
  }, [selectedPlace]);

  return (
    <div className="flex flex-col w-full h-screen">
      <div id="dropdown-layer"></div>
      <div ref={mapContainer} className="flex-1 w-full h-full map-container" />

      <div className="map-ui"></div>

      {!isMobile && (
        <>
          <div className="desktop-ui">
            <InfoMapControls
              flyTo={flyTo}
              mapRef={mapRef}
              style={style}
              setStyle={setStyle}
              query={query}
              setQuery={setQuery}
              handleSearch={handleSearch}
              places={places}
              selectedPlace={selectedPlace}
              selectPlace={selectPlace}
              onOpenMemoryMap={onOpenMemoryMap}
              isConnected={isConnected}
              email={email}
              onConnectAccount={onConnectAccount}
              onDisconnectAccount={onDisconnectAccount}
            />
          </div>

          <PlaceDetailsPopup
            selectedPlace={selectedPlace}
            popupPos={popupPos}
            onClose={() => setSelectedItem(null)}
          />
        </>
      )}

      {isMobile && (
        <div className="mobile-ui">
          <InfoMapMobile
            query={query}
            setQuery={setQuery}
            mapRef={mapRef}
            handleSearch={handleSearch}
            style={style}
            setStyle={setStyle}
            places={places}
            selectedPlace={selectedPlace}
            selectPlace={selectPlace}
            setSelectedItem={setSelectedItem}
            onOpenMemoryMap={onOpenMemoryMap}
            isConnected={isConnected}
            email={email}
            onConnectAccount={onConnectAccount}
            onDisconnectAccount={onDisconnectAccount}
          />
        </div>
      )}

      <button className="map-fab locate-me-btn" onClick={handleLocateMe}>
        <span className="locate-me-inner"></span>
      </button>
    </div>
  );
}

export default React.memo(InfoMapShell);
