import React, { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon, map as createMap, marker, polyline, tileLayer } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GeoPoint, Job, Language } from '../types';
import { localizePlaceText } from '../utils/uiText';
import { geocodePlace } from '../utils/places';
import { MapPin, Navigation, X } from 'lucide-react';

interface UberMapViewProps {
  language: Language;
  isOnline: boolean;
  activeJob: Job | null;
  incomingJob: Job | null;
  suggestedJob?: Job | null;
  nearbyJobs?: Job[];
  onSelectSite?: (job: Job) => void;
  workerLocation?: string;
  workerPositionOverride?: GeoPoint | null;
  onWorkerPositionChange?: (position: GeoPoint) => void;
  onWorkerPositionError?: (error?: GeolocationPositionError) => void;
  onWorkerAtDestination?: () => void;
  hasArrived?: boolean;
  customLocationText?: string;
  hideLocationCard?: boolean;
  autoNavigate?: boolean;
}

interface Coordinates extends GeoPoint {}
interface RouteStep {
  name?: string;
  distance?: number;
  maneuver?: { type?: string; modifier?: string; location?: [number, number] };
}
interface RouteResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
    legs?: Array<{ steps?: RouteStep[] }>;
  }>;
}
interface ActiveRoute {
  points: [number, number][];
  distance: number;
  duration: number;
  steps: RouteStep[];
}

export const DEFAULT_WORKER_COORDS: Coordinates = { lat: 12.9716, lon: 77.6412 };
const ROUTER_BASE = (import.meta.env.VITE_OSRM_ROUTER_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
const MAP_TILE_URL = import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const MAP_COPY: Record<
  Language,
  {
    start: string;
    starting: string;
    stop: string;
    locating: string;
    findingDestination: string;
    routeError: string;
    yourLocation: string;
    arrival: string;
    continue: string;
    head: string;
    turn: string;
    onto: string;
    roundabout: string;
    directions: Record<string, string>;
  }
> = {
  en: {
    start: 'Start navigation',
    starting: 'Finding route…',
    stop: 'End navigation',
    locating: 'Locating…',
    findingDestination: 'Finding worksite…',
    routeError: 'Route unavailable.',
    yourLocation: 'Your location',
    arrival: 'You have arrived',
    continue: 'Continue straight',
    head: 'Head toward',
    turn: 'Turn',
    onto: 'onto',
    roundabout: 'At the roundabout',
    directions: {
      left: 'left',
      right: 'right',
      'slight left': 'slightly left',
      'slight right': 'slightly right',
      'sharp left': 'sharply left',
      'sharp right': 'sharply right',
      uturn: 'make a U-turn',
      straight: 'straight',
    },
  },
  hi: {
    start: 'नेविगेशन शुरू करें',
    starting: 'रास्ता खोज रहे हैं…',
    stop: 'नेविगेशन बंद करें',
    locating: 'लोकेशन खोज रहे हैं…',
    findingDestination: 'काम की जगह खोज रहे हैं…',
    routeError: 'रास्ता नहीं मिला।',
    yourLocation: 'आपकी लोकेशन',
    arrival: 'आप पहुँच गए हैं',
    continue: 'सीधे आगे बढ़ें',
    head: 'आगे बढ़ें',
    turn: 'मुड़ें',
    onto: 'की ओर',
    roundabout: 'गोल चक्कर पर',
    directions: {
      left: 'बाएँ',
      right: 'दाएँ',
      'slight left': 'हल्का बाएँ',
      'slight right': 'हल्का दाएँ',
      'sharp left': 'तेज़ बाएँ',
      'sharp right': 'तेज़ दाएँ',
      uturn: 'यू-टर्न लें',
      straight: 'सीधे',
    },
  },
  bn: {
    start: 'নেভিগেশন শুরু করুন',
    starting: 'রাস্তা খোঁজা হচ্ছে…',
    stop: 'নেভিগেশন বন্ধ করুন',
    locating: 'অবস্থান খোঁজা হচ্ছে…',
    findingDestination: 'কাজের স্থান খোঁজা হচ্ছে…',
    routeError: 'রাস্তা পাওয়া যায়নি।',
    yourLocation: 'আপনার অবস্থান',
    arrival: 'আপনি পৌঁছে গেছেন',
    continue: 'সোজা এগিয়ে যান',
    head: 'এগিয়ে যান',
    turn: 'মোড় নিন',
    onto: 'দিকে',
    roundabout: 'গোলচত্বরে',
    directions: {
      left: 'বাঁদিকে',
      right: 'ডানদিকে',
      'slight left': 'সামান্য বাঁদিকে',
      'slight right': 'সামান্য ডানদিকে',
      'sharp left': 'তীব্র বাঁদিকে',
      'sharp right': 'তীব্র ডানদিকে',
      uturn: 'ইউ-টার্ন নিন',
      straight: 'সোজা',
    },
  },
  mr: {
    start: 'नेव्हिगेशन सुरू करा',
    starting: 'मार्ग शोधत आहे…',
    stop: 'नेव्हिगेशन थांबवा',
    locating: 'स्थान शोधत आहे…',
    findingDestination: 'कामाचे ठिकाण शोधत आहे…',
    routeError: 'मार्ग उपलब्ध नाही.',
    yourLocation: 'तुमचे स्थान',
    arrival: 'तुम्ही पोहोचलात',
    continue: 'सरळ पुढे जा',
    head: 'पुढे जा',
    turn: 'वळा',
    onto: 'च्या दिशेने',
    roundabout: 'गोल चौकात',
    directions: {
      left: 'डावीकडे',
      right: 'उजवीकडे',
      'slight left': 'थोडे डावीकडे',
      'slight right': 'थोडे उजवीकडे',
      'sharp left': 'तीव्र डावीकडे',
      'sharp right': 'तीव्र उजवीकडे',
      uturn: 'यू-टर्न घ्या',
      straight: 'सरळ',
    },
  },
  te: {
    start: 'నావిగేషన్ ప్రారంభించండి',
    starting: 'మార్గాన్ని కనుగొంటోంది…',
    stop: 'నావిగేషన్ ఆపండి',
    locating: 'స్థానాన్ని కనుగొంటోంది…',
    findingDestination: 'పని ప్రదేశాన్ని కనుగొంటోంది…',
    routeError: 'మార్గం అందుబాటులో లేదు.',
    yourLocation: 'మీ స్థానం',
    arrival: 'మీరు చేరుకున్నారు',
    continue: 'నేరుగా కొనసాగండి',
    head: 'ముందుకు వెళ్లండి',
    turn: 'తిరగండి',
    onto: 'వైపు',
    roundabout: 'రౌండ్అబౌట్ వద్ద',
    directions: {
      left: 'ఎడమవైపు',
      right: 'కుడివైపు',
      'slight left': 'కొద్దిగా ఎడమవైపు',
      'slight right': 'కొద్దిగా కుడివైపు',
      'sharp left': 'తీవ్రంగా ఎడమవైపు',
      'sharp right': 'తీవ్రంగా కుడివైపు',
      uturn: 'యూ-టర్న్ తీసుకోండి',
      straight: 'నేరుగా',
    },
  },
};

const distanceKm = (a: GeoPoint, b: GeoPoint) => {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDelta = radians(b.lat - a.lat);
  const lonDelta = radians(b.lon - a.lon);
  const value =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

const deterministicOffset = (origin: GeoPoint, index: number, km: number): GeoPoint => {
  const bearings = [35, 125, 225, 310, 75, 175, 265, 15];
  const angleRad = (bearings[index % bearings.length] * Math.PI) / 180;
  const radiusKm = Math.max(0.4, Math.min(km || 1.2, 3.2));
  const latOffset = (radiusKm * Math.cos(angleRad)) / 111;
  const lonOffset = (radiusKm * Math.sin(angleRad)) / (111 * Math.cos((origin.lat * Math.PI) / 180));
  return {
    lat: origin.lat + latOffset,
    lon: origin.lon + lonOffset,
  };
};

const buildSmoothCurvedFallbackRoute = (origin: GeoPoint, target: GeoPoint): [number, number][] => {
  const midLat = (origin.lat + target.lat) / 2 + (target.lon - origin.lon) * 0.14;
  const midLon = (origin.lon + target.lon) / 2 - (target.lat - origin.lat) * 0.14;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const inv = 1 - t;
    return [
      inv * inv * origin.lat + 2 * inv * t * midLat + t * t * target.lat,
      inv * inv * origin.lon + 2 * inv * t * midLon + t * t * target.lon,
    ];
  });
};

const routeArrowIcon = (bearing: number) =>
  divIcon({
    className: 'kaamsetu-route-arrow-host',
    html: `<span class="kaamsetu-route-arrow" style="transform:rotate(${bearing}deg)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 21l-8-4-8 4 8-18Z" fill="currentColor" stroke="none"/></svg></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });

const workerIcon = () =>
  divIcon({
    className: 'kaamsetu-worker-marker-host',
    html: '<span class="kaamsetu-worker-marker"><span class="kaamsetu-worker-marker__pulse"></span><span class="kaamsetu-worker-marker__core"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 3 15 9-7 2-3 7L5 3Z" fill="currentColor" stroke="white" stroke-width="1.8" stroke-linejoin="round"/></svg></span></span>',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

const workLocationIcon = () =>
  divIcon({
    className: 'kaamsetu-job-marker-host',
    html: '<span class="kaamsetu-job-marker"><svg viewBox="0 0 28 36" aria-hidden="true"><path d="M14 1C6.82 1 1 6.82 1 14c0 9.1 13 21 13 21s13-11.9 13-21C27 6.82 21.18 1 14 1Z" fill="currentColor" stroke="white" stroke-width="2"/><circle cx="14" cy="14" r="4.5" fill="white"/></svg></span>',
    iconSize: [34, 42],
    iconAnchor: [17, 38],
  });

const nearbyJobPinIcon = (accent: 'amber' | 'blue') =>
  divIcon({
    className: 'kaamsetu-nearby-marker-host',
    html: `<span class="kaamsetu-nearby-marker ${accent === 'blue' ? 'kaamsetu-nearby-marker--blue' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

const bearingDegrees = (start: GeoPoint, end: GeoPoint) => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const toDegrees = (radians: number) => (radians * 180) / Math.PI;
  const lat1 = toRadians(start.lat);
  const lat2 = toRadians(end.lat);
  const lonDelta = toRadians(end.lon - start.lon);
  const y = Math.sin(lonDelta) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(lonDelta);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
};

const describeStep = (step: RouteStep | undefined, arrived: boolean, copy: typeof MAP_COPY[Language]) => {
  if (arrived) return copy.arrival;
  if (!step) return copy.start;
  const { type, modifier } = step.maneuver || {};
  const street = step.name ? ` ${step.name}` : '';
  if (type === 'depart') return `${copy.head}${street ? ` ${copy.onto}${street}` : ''}`;
  if (type === 'turn' || type === 'end of road') {
    const direction = copy.directions[modifier || 'straight'] || modifier || copy.directions.straight;
    return `${copy.turn} ${direction}${street ? ` ${copy.onto}${street}` : ''}`;
  }
  if (type === 'roundabout' || type === 'rotary') return `${copy.roundabout}${street ? ` ${copy.onto}${street}` : ''}`;
  if (type === 'arrive') return copy.continue;
  return `${copy.continue}${street ? ` ${copy.onto}${street}` : ''}`;
};

export const UberMapView: React.FC<UberMapViewProps> = ({
  language,
  isOnline,
  activeJob,
  incomingJob,
  nearbyJobs = [],
  onSelectSite,
  workerLocation = '',
  workerPositionOverride = null,
  onWorkerPositionChange,
  onWorkerPositionError,
  onWorkerAtDestination,
  hasArrived = false,
  customLocationText,
  hideLocationCard = true,
  autoNavigate = false,
}) => {
  const copy = MAP_COPY[language];
  const mapJob = activeJob || incomingJob;

  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const workerMarker = useRef<any>(null);
  const destinationMarker = useRef<any>(null);
  const nearbyMarkers = useRef<any[]>([]);
  const routeLayers = useRef<any[]>([]);
  const hasFitRoute = useRef(false);
  const firstFixDone = useRef(false);

  const onWorkerPositionChangeRef = useRef(onWorkerPositionChange);
  const onWorkerPositionErrorRef = useRef(onWorkerPositionError);
  const onWorkerAtDestinationRef = useRef(onWorkerAtDestination);
  const onSelectSiteRef = useRef(onSelectSite);

  const [workerPosition, setWorkerPosition] = useState<Coordinates>(
    workerPositionOverride || DEFAULT_WORKER_COORDS,
  );
  const [jobPosition, setJobPosition] = useState<Coordinates | null>(null);
  const [navigationActive, setNavigationActive] = useState(false);
  const [route, setRoute] = useState<ActiveRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  useEffect(() => {
    onWorkerPositionChangeRef.current = onWorkerPositionChange;
    onWorkerPositionErrorRef.current = onWorkerPositionError;
    onWorkerAtDestinationRef.current = onWorkerAtDestination;
    onSelectSiteRef.current = onSelectSite;
  }, [onWorkerPositionChange, onWorkerPositionError, onWorkerAtDestination, onSelectSite]);

  useEffect(() => {
    if (workerPositionOverride) {
      setWorkerPosition(workerPositionOverride);
    }
  }, [workerPositionOverride?.lat, workerPositionOverride?.lon]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapElement.current || mapInstance.current) return;
    const map = createMap(mapElement.current, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
    }).setView([workerPosition.lat, workerPosition.lon], 14);

    tileLayer(MAP_TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
      className: 'kaamsetu-map-tiles',
    }).addTo(map);

    mapInstance.current = map;
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(mapElement.current);
    const resizeTimer = window.setTimeout(() => map.invalidateSize({ pan: false }), 250);

    return () => {
      window.clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      workerMarker.current?.remove();
      destinationMarker.current?.remove();
      nearbyMarkers.current.forEach((m) => m.remove());
      routeLayers.current.forEach((l) => l.remove());
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  // Optional live GPS watcher (non-blocking — defaults smoothly to Bengaluru coords)
  useEffect(() => {
    if (!isOnline && !activeJob && !incomingJob) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lon: coords.longitude };
        setWorkerPosition(point);
        onWorkerPositionChangeRef.current?.(point);
      },
      (error) => onWorkerPositionErrorRef.current?.(error),
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 8000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [isOnline, activeJob?.id, incomingJob?.id]);

  // Resolve target active job coordinates immediately (with deterministic fallback)
  useEffect(() => {
    let active = true;
    hasFitRoute.current = false;
    if (!mapJob) {
      setJobPosition(null);
      setRoute(null);
      setNavigationActive(false);
      return () => {
        active = false;
      };
    }

    if (mapJob.locationCoordinates) {
      setJobPosition(mapJob.locationCoordinates);
      return () => {
        active = false;
      };
    }

    // Immediate deterministic position so route renders instantly with no blank wait
    const immediatePoint = deterministicOffset(workerPosition, 1, mapJob.distanceKm || 1.8);
    setJobPosition(immediatePoint);

    // Enrich with real geocoding if available
    const address = [mapJob.locationAddress, mapJob.siteName, 'Bengaluru, India'].join(', ');
    void geocodePlace(address).then((place) => {
      if (!active || !place) return;
      setJobPosition({ lat: place.lat, lon: place.lon });
    });

    return () => {
      active = false;
    };
  }, [mapJob?.id, mapJob?.locationCoordinates?.lat, mapJob?.locationCoordinates?.lon]);

  // Auto-route when active job is present and not yet arrived
  useEffect(() => {
    if (!mapJob || !jobPosition || hasArrived) {
      setNavigationActive(false);
      setRoute(null);
      return;
    }

    const controller = new AbortController();
    setNavigationActive(true);
    setRouteLoading(true);

    // Immediately show a clean curved route while OSRM loads
    const fallbackPoints = buildSmoothCurvedFallbackRoute(workerPosition, jobPosition);
    const fallbackDist = distanceKm(workerPosition, jobPosition) * 1000;
    setRoute({
      points: fallbackPoints,
      distance: fallbackDist,
      duration: Math.max(120, Math.round((fallbackDist / 1000) * 210)),
      steps: [],
    });

    const coords = `${workerPosition.lon},${workerPosition.lat};${jobPosition.lon},${jobPosition.lat}`;
    void fetch(
      `${ROUTER_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as RouteResponse;
        const result = payload.routes?.[0];
        if (payload.code !== 'Ok' || !result?.geometry?.coordinates?.length) return;
        setRoute({
          points: result.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
          distance: result.distance,
          duration: result.duration,
          steps: result.legs?.flatMap((leg) => leg.steps || []) || [],
        });
      })
      .catch(() => {
        // Curved fallback route is already displayed cleanly
      })
      .finally(() => {
        if (!controller.signal.aborted) setRouteLoading(false);
      });

    return () => controller.abort();
  }, [mapJob?.id, jobPosition?.lat, jobPosition?.lon, hasArrived, autoNavigate]);

  // Render worker marker & destination marker
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    if (!workerMarker.current) {
      workerMarker.current = marker([workerPosition.lat, workerPosition.lon], {
        icon: workerIcon(),
        zIndexOffset: 1000,
        title: copy.yourLocation,
      }).addTo(map);
    } else {
      workerMarker.current.setLatLng([workerPosition.lat, workerPosition.lon]);
    }

    if (!firstFixDone.current && !jobPosition) {
      map.setView([workerPosition.lat, workerPosition.lon], 14, { animate: false });
      firstFixDone.current = true;
    }

    if (jobPosition) {
      if (!destinationMarker.current) {
        destinationMarker.current = marker([jobPosition.lat, jobPosition.lon], {
          icon: workLocationIcon(),
          zIndexOffset: 900,
          title: mapJob?.siteName || 'Work site',
        }).addTo(map);
      } else {
        destinationMarker.current.setLatLng([jobPosition.lat, jobPosition.lon]);
      }
    } else if (destinationMarker.current) {
      destinationMarker.current.remove();
      destinationMarker.current = null;
    }
  }, [workerPosition, jobPosition, copy.yourLocation, mapJob?.siteName]);

  // Render nearby job pins when online on the Duty Radar screen
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    nearbyMarkers.current.forEach((m) => m.remove());
    nearbyMarkers.current = [];

    if (!isOnline || mapJob || nearbyJobs.length === 0) return;

    const boundsPoints: [number, number][] = [[workerPosition.lat, workerPosition.lon]];

    nearbyJobs.slice(0, 6).forEach((job, idx) => {
      const point = job.locationCoordinates || deterministicOffset(workerPosition, idx, job.distanceKm);
      boundsPoints.push([point.lat, point.lon]);
      const pin = marker([point.lat, point.lon], {
        icon: nearbyJobPinIcon(idx % 3 === 0 ? 'blue' : 'amber'),
        zIndexOffset: 700 + idx,
        title: job.title,
      })
        .addTo(map)
        .on('click', () => onSelectSiteRef.current?.(job));
      nearbyMarkers.current.push(pin);
    });

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, {
        paddingTopLeft: [36, 120],
        paddingBottomRight: [36, 280],
        maxZoom: 14,
        animate: true,
      });
    }
  }, [isOnline, mapJob?.id, nearbyJobs, workerPosition.lat, workerPosition.lon]);

  // Render route polyline for active job travel
  useEffect(() => {
    const map = mapInstance.current;
    routeLayers.current.forEach((layer) => layer.remove());
    routeLayers.current = [];

    if (!map || !route || route.points.length < 2) return;

    const casing = polyline(route.points, {
      color: '#ffffff',
      weight: 9,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);

    const routeLine = polyline(route.points, {
      color: '#2F5AF0',
      weight: 5,
      opacity: 0.96,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);

    const midIndex = Math.floor(route.points.length * 0.45);
    const point = route.points[midIndex];
    const next = route.points[Math.min(route.points.length - 1, midIndex + 1)];
    const arrow = marker(point, {
      icon: routeArrowIcon(
        bearingDegrees({ lat: point[0], lon: point[1] }, { lat: next[0], lon: next[1] }),
      ),
      interactive: false,
      zIndexOffset: 650,
    }).addTo(map);

    routeLayers.current = [casing, routeLine, arrow];

    if (!hasFitRoute.current) {
      map.fitBounds(routeLine.getBounds(), {
        paddingTopLeft: [42, 130],
        paddingBottomRight: [42, 300],
        maxZoom: 15,
        animate: true,
      });
      hasFitRoute.current = true;
    }
  }, [route]);

  const nextStep = useMemo(() => {
    if (!route) return undefined;
    return route.steps.find((step) => step.maneuver?.type && step.maneuver.type !== 'depart');
  }, [route]);

  const locationLabel =
    customLocationText ||
    (hasArrived && activeJob
      ? localizePlaceText(activeJob.siteName, language)
      : mapJob
        ? localizePlaceText(mapJob.locationAddress, language)
        : workerLocation || 'Indiranagar, Bengaluru');

  return (
    <div className="relative isolate h-full min-h-0 w-full overflow-hidden bg-[#edf0f5]">
      <div ref={mapElement} className="absolute inset-0 z-0" aria-label="Interactive map" />

      {!hideLocationCard && (
        <div className="absolute left-3 top-3 z-[500] flex max-w-[min(70%,280px)] items-center gap-1.5 truncate rounded-xl bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur-sm">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2F5AF0]" />
          <span className="truncate text-[11px] font-semibold text-slate-700">{locationLabel}</span>
        </div>
      )}

      {/* Compact floating turn/ETA banner only when route has turn-by-turn steps and user didn't hide overlays */}
      {navigationActive && mapJob && !hasArrived && nextStep && !hideLocationCard && (
        <section
          aria-live="polite"
          className="absolute left-3 right-3 top-[128px] z-[500] flex items-center gap-2.5 rounded-2xl bg-white/95 px-3 py-2.5 shadow-[0_6px_20px_rgba(15,23,42,0.12)] backdrop-blur-sm"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F5AF0] text-white">
            <Navigation className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#2F5AF0]">
              {routeLoading
                ? copy.starting
                : route
                  ? `${(route.distance / 1000).toFixed(1)} km · ${Math.max(1, Math.round(route.duration / 60))} min`
                  : copy.start}
            </p>
            <p className="truncate text-[12.5px] font-bold text-slate-900">
              {describeStep(nextStep, hasArrived, copy)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNavigationActive(false)}
            aria-label={copy.stop}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </section>
      )}
    </div>
  );
};
