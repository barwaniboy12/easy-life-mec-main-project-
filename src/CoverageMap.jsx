import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import coverageData from "./assets/mapeasy.geojson?raw";
import "./CoverageMap.css";

export default function CoverageMap() {
  const mapRef = useRef(null);

  useEffect(() => {
    const map = L.map(mapRef.current, {
      scrollWheelZoom: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const coverage = L.geoJSON(JSON.parse(coverageData), {
      style: {
        color: "#168bd0",
        weight: 3,
        fillColor: "#80ceff",
        fillOpacity: 0.35,
      },
    }).addTo(map);

    map.fitBounds(coverage.getBounds(), { padding: [25, 25] });

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(mapRef.current);

    return () => {
      observer.disconnect();
      map.remove();
    };
  }, []);

  return (
    <section className="coverage-section" aria-labelledby="coverage-title">
      <h2 id="coverage-title">Our Service Coverage Areas</h2>
      <div
        className="coverage-map"
        ref={mapRef}
        aria-label="Interactive map of Easy Life service coverage"
      />
      <p className="coverage-description">
        Easy Life provides home maintenance services within the highlighted areas on the map.
      </p>
    </section>
  );
}
