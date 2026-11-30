'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

interface Props {
  lat?: number;
  lng?: number;
  center: [number, number];
  onMove: (lat: number, lng: number) => void;
}

// Pin propio (divIcon): evita los problemas de rutas de imágenes de Leaflet con el empaquetador
const pin = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [28, 38], iconAnchor: [14, 38] });

export default function DeliveryMap({ lat, lng, center, onMove }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | undefined>(undefined);
  const marker = useRef<L.Marker | undefined>(undefined);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!box.current || map.current) return;
    const instance = L.map(box.current).setView(center, 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(instance);
    // Tocar el mapa también coloca el pin
    instance.on('click', (e: L.LeafletMouseEvent) => onMoveRef.current(e.latlng.lat, e.latlng.lng));
    map.current = instance;
    return () => {
      instance.remove();
      map.current = undefined;
      marker.current = undefined;
    };
  }, [center]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || lat === undefined || lng === undefined) return;
    if (!marker.current) {
      marker.current = L.marker([lat, lng], { icon: pin, draggable: true }).addTo(instance);
      marker.current.on('dragend', () => {
        const p = marker.current!.getLatLng();
        onMoveRef.current(p.lat, p.lng);
      });
    } else {
      marker.current.setLatLng([lat, lng]);
    }
    instance.setView([lat, lng], Math.max(instance.getZoom(), 16));
  }, [lat, lng]);

  return <div ref={box} className="delivery-map" role="application" aria-label="Mapa de entrega" />;
}
