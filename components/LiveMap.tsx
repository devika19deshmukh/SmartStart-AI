"use client";
import { APIProvider, Map, Marker } from '@vis.gl/react-google-maps';

interface LiveMapProps {
  center: { lat: number; lng: number } | null;
  markers: Array<{ position: { lat: number; lng: number } }>;
}

export default function LiveMap({ center, markers }: LiveMapProps) {
  return (
    <div className="h-full w-full rounded-[40px] overflow-hidden border border-[#031927]/10 shadow-2xl bg-[#031927]">
      <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''}>
        <Map
          defaultCenter={center || { lat: 22.7196, lng: 75.8577 }}
          defaultZoom={14}
          gestureHandling={'greedy'}
          disableDefaultUI={true}
          mapId="bf51a910020ad25a" 
        >
          {markers.map((m, i) => (
            <Marker key={i} position={m.position} />
          ))}
        </Map>
      </APIProvider>
    </div>
  );
}
