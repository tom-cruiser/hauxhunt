"use client";

import { logout } from "@/lib/api/session";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Clock3,
  FileCheck2,
  MapPin,
  Mic,
  Search,
} from "lucide-react";

import { Wordmark } from "@/components/layout/wordmark";
import {
  CurrencySelector,
  formatCurrencyRange,
  useDisplayCurrency,
} from "@/components/currency/currency-selector";
import { ListingCard } from "@/components/sections/featured-listings/listing-card";
import type { MockListing } from "@/data/hero-search-demo";
import { useSavedProperties } from "@/hooks/use-saved-properties";
import { useViewingRequests } from "@/hooks/use-viewing-requests";
import {
  RENTER_APPLICATIONS,
  type RenterApplication,
} from "@/data/renter-applications";
import { subscribeToOwnerApplications } from "@/lib/owner-data";
import { fetchListings } from "@/lib/api/listings";
import { listingImage } from "@/lib/listing-images";
import { VoiceInputButton } from "@/components/listings/voice-input-button";
import { TrendingLocations } from "@/components/sections/trending-locations/trending-locations";
import { useScrolled } from "@/hooks/use-scrolled";
import { getTotalUnreadCount } from "@/lib/message-threads";
import {
  getUnreadNotificationCount,
  subscribeToNotifications,
} from "@/lib/notifications";
import { NotificationsDrawer } from "@/components/renter/notifications-drawer";
import { LanguageSwitcher } from "@/components/language/language-switcher";
import { useTranslation } from "@/components/language/use-translation";
import heroImage from "@/assets/images/house-isolated-field.jpg";
import julienProfile from "@/assets/images/julien.jpg";
import emptyIllustration from "@/assets/images/empty.png";

const UPCOMING_VISIT_STATUSES = new Set([
  "awaiting_confirmation",
  "confirmed",
  "new_time_suggested",
  "reschedule_requested",
]);

const DATE_LOCALES: Record<string, string> = {
  en: "en-GB",
  fr: "fr-FR",
};

// Browsers ship no Kinyarwanda date names, so they are written out here in
// the same style as the existing translations ("Ku wa Kabiri, itariki 11 Kanama").
const RW_WEEKDAYS = ["Ku cyumweru", "Ku wa Mbere", "Ku wa Kabiri", "Ku wa Gatatu", "Ku wa Kane", "Ku wa Gatanu", "Ku wa Gatandatu"];
const RW_MONTHS = ["Mutarama", "Gashyantare", "Werurwe", "Mata", "Gicurasi", "Kamena", "Nyakanga", "Kanama", "Nzeri", "Ukwakira", "Ugushyingo", "Ukuboza"];

function formatVisitWhen(locale: string, startsAt: string | undefined, date: string, time: string) {
  const when = new Date(startsAt ?? `${date}T00:00:00`);
  if (locale === "rw") {
    const day = `${RW_WEEKDAYS[when.getDay()]}, itariki ${when.getDate()} ${RW_MONTHS[when.getMonth()]}`;
    if (!startsAt) return `${day} · ${time}`;
    const clock = `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
    return `${day} · Saa ${clock}`;
  }
  const dateLocale = DATE_LOCALES[locale] ?? "en-GB";
  const day = when.toLocaleDateString(dateLocale, { weekday: "short", day: "numeric", month: "short" });
  const clock = startsAt
    ? when.toLocaleTimeString(dateLocale, { hour: "numeric", minute: "2-digit" })
    : time;
  return `${day} · ${clock}`;
}

const APPLICATION_STATUS_KEYS: Record<string, string> = {
  Draft: "draft",
  Submitted: "submitted",
  "Under Review": "underReview",
  "Action Required": "actionRequired",
  "Decision Pending": "decisionPending",
  Approved: "approved",
  "Not Selected": "notSelected",
  Completed: "completed",
  Withdrawn: "withdrawn",
};

type DashboardListing = {
  id: string;
  title: string;
  type: string;
  location: string;
  price: string;
  bedrooms: number;
  bathrooms?: number;
  area?: number;
  furnished: boolean;
  image: StaticImageData;
  href: string;
};

function toDashboardListing(listing: MockListing): DashboardListing {
  return {
    id: listing.id,
    title: listing.title,
    type: listing.typeLabel ?? "House",
    location: listing.location,
    price: `${listing.currency} ${listing.price.toLocaleString()}`,
    bedrooms: listing.bedrooms,
    bathrooms: listing.bathrooms,
    area: listing.areaM2,
    furnished: listing.furnished ?? listing.amenities.includes("Furnished"),
    image: listingImage(listing.id),
    href: `/properties/${listing.id}`,
  };
}

const RENTER_NAV_GROUPS = [
  {
    labelKey: "renterDashboard.nav.groups.findHome.label",
    links: [
      ["renterDashboard.nav.groups.findHome.listings", "/renter-dashboard/properties"],
      ["renterDashboard.nav.groups.findHome.myFavourites", "/renter-dashboard/saved"],
      ["renterDashboard.nav.groups.findHome.savedSearches", "/renter-dashboard/saved-searches"],
      ["renterDashboard.nav.groups.findHome.myViewings", "/renter-dashboard/visits"],
      ["renterDashboard.nav.groups.findHome.applications", "/renter-dashboard/applications"],
    ],
  },
  {
    labelKey: "renterDashboard.nav.groups.myHome.label",
    links: [
      ["renterDashboard.nav.groups.myHome.myRentals", "/renter-dashboard/rentals"],
      ["renterDashboard.nav.groups.myHome.payments", "/renter-dashboard/payments"],
      ["renterDashboard.nav.groups.myHome.maintenance", "/renter-dashboard/maintenance"],
    ],
  },
  {
    labelKey: "renterDashboard.nav.groups.findFlatmate.label",
    links: [
      ["renterDashboard.nav.groups.findFlatmate.browseFlatmates", "/flatmates?from=renter"],
      ["renterDashboard.nav.groups.findFlatmate.myFlatmateProfile", "/renter-dashboard/flatmates/profile"],
      ["renterDashboard.nav.groups.findFlatmate.matches", "/renter-dashboard/flatmates/matches"],
    ],
  },
] as const;

const PROFILE_LINKS = [
  ["renterDashboard.profileMenu.myAccount", "/renter-dashboard/account"],
  ["renterDashboard.profileMenu.helpCenter", "/renter-dashboard/help"],
  ["renterDashboard.profileMenu.sendFeedback", "/feedback"],
] as const;

type SpeechRecognitionEventLike = {
  results: ArrayLike<{ 0: { transcript: string } }>;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type ReverseGeocodeResult = {
  display_name?: string;
  address?: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
  };
};

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export default function RenterDashboardPage() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  // Mock, session-only count (not a real synced inbox) — same source the
  // shared nav bar reads, kept in sync here since this page has its own
  // bespoke header rather than <RenterCatalogueTopBar />.
  const unreadMessageCount = useSyncExternalStore(
    subscribeToStorage,
    () => getTotalUnreadCount(),
    () => 0
  );
  const unreadNotificationCount = useSyncExternalStore(
    subscribeToNotifications,
    getUnreadNotificationCount,
    () => 0,
  );
  const displayCurrency = useDisplayCurrency();
  const { scrolled, sentinelRef, threshold } = useScrolled(40);
  const [profileOpen, setProfileOpen] = useState(false);
  const [openNavMenu, setOpenNavMenu] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");
  const [listingPage, setListingPage] = useState(1);
  const [locationFilter, setLocationFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("Any Type");
  const [priceFilter, setPriceFilter] = useState("Any Price");
  const [bedroomFilter, setBedroomFilter] = useState("Any");
  const [bathroomFilter, setBathroomFilter] = useState("Any");
  const [searchQuery, setSearchQuery] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [usingCurrentLocation, setUsingCurrentLocation] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceTranscriptRef = useRef("");
  const [listings, setListings] = useState<DashboardListing[]>([]);
  const viewings = useViewingRequests();
  const todayKey = new Date().toISOString().slice(0, 10);
  const upcomingVisits = viewings
    .filter(
      (visit) =>
        visit.date >= todayKey && UPCOMING_VISIT_STATUSES.has(visit.status),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextVisit = upcomingVisits[0];
  const [applications, setApplications] = useState<RenterApplication[]>([]);
  useEffect(() => {
    const sync = () => setApplications([...RENTER_APPLICATIONS]);
    sync();
    return subscribeToOwnerApplications(sync);
  }, []);
  const latestApplication = applications.find(
    (application) =>
      application.status !== "Draft" && application.status !== "Withdrawn",
  );
  const { listings: savedListings } = useSavedProperties();
  useEffect(() => {
    let cancelled = false;
    fetchListings()
      .then((data) => {
        if (!cancelled)
          setListings(
            data
              .filter((listing) => (listing.purpose ?? "rent") === "rent")
              .map(toDashboardListing),
          );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const filteredListings = listings.filter((listing) => {
    const locationMatches = listing.location
      .toLowerCase()
      .includes(locationFilter.trim().toLowerCase());
    const typeMatches = typeFilter === "Any Type" || typeFilter === listing.type;
    const numericPrice = Number(listing.price.replace(/[^0-9.]/g, ""));
    const priceMatches =
      priceFilter === "Any Price" ||
      (priceFilter === "Under USD 500" && numericPrice < 500) ||
      (priceFilter === "USD 500–1,000" &&
        numericPrice >= 500 &&
        numericPrice <= 1000) ||
      (priceFilter === "USD 1,000–2,000" &&
        numericPrice > 1000 &&
        numericPrice <= 2000) ||
      (priceFilter === "Above USD 2,000" && numericPrice > 2000);
    const bedroomsMatch =
      bedroomFilter === "Any" ||
      (bedroomFilter === "4+"
        ? listing.bedrooms >= 4
        : listing.bedrooms === Number(bedroomFilter));
    const bathroomsMatch =
      bathroomFilter === "Any" ||
      (bathroomFilter === "4+"
        ? (listing.bathrooms ?? 0) >= 4
        : listing.bathrooms === Number(bathroomFilter));
    return (
      locationMatches &&
      typeMatches &&
      priceMatches &&
      bedroomsMatch &&
      bathroomsMatch
    );
  });
  const listingOffset = filteredListings.length
    ? ((listingPage - 1) * 4) % filteredListings.length
    : 0;
  const visibleListings = [
    ...filteredListings.slice(listingOffset),
    ...filteredListings.slice(0, listingOffset),
  ];

  useEffect(() => {
    const closeProfileOnOutsideClick = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", closeProfileOnOutsideClick);
    return () =>
      document.removeEventListener("mousedown", closeProfileOnOutsideClick);
  }, []);

  const useCurrentLocation = () => {
    const demoAddress = "31 KG 152 St, Kigali";
    setUsingCurrentLocation(true);
    setSearchQuery(demoAddress);

    if (!navigator.geolocation) {
      return;
    }

    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const endpoint = new URL(
            "https://nominatim.openstreetmap.org/reverse",
          );
          endpoint.searchParams.set("format", "jsonv2");
          endpoint.searchParams.set("lat", String(coords.latitude));
          endpoint.searchParams.set("lon", String(coords.longitude));
          endpoint.searchParams.set("zoom", "18");
          endpoint.searchParams.set("addressdetails", "1");
          endpoint.searchParams.set("layer", "address");
          endpoint.searchParams.set("accept-language", "en");
          const response = await fetch(endpoint);
          if (!response.ok) throw new Error("Address lookup failed");
          const result = (await response.json()) as ReverseGeocodeResult;
          const address = result.address;
          const street = [
            address?.house_number,
            address?.road ?? address?.pedestrian,
          ]
            .filter(Boolean)
            .join(" ");
          const area = address?.neighbourhood ?? address?.suburb;
          const city = address?.city ?? address?.town ?? address?.village;
          const readableAddress =
            [street, area, city].filter(Boolean).join(", ") ||
            result.display_name?.split(",").slice(0, 3).join(",").trim();
          if (!readableAddress) throw new Error("No street address found");
          setSearchQuery(readableAddress);
        } catch {
          setSearchQuery(demoAddress);
        } finally {
          setLocationLoading(false);
        }
      },
      () => {
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const toggleVoiceSearch = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const browserWindow = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition =
      browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setUsingCurrentLocation(false);
      setSearchQuery(t("hero.search.voiceNotSupported"));
      return;
    }

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      voiceTranscriptRef.current = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
    };
    recognition.onend = () => {
      if (voiceTranscriptRef.current) {
        setUsingCurrentLocation(false);
        setSearchQuery(voiceTranscriptRef.current);
      }
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    voiceTranscriptRef.current = "";
    setListening(true);
    recognition.start();
  };

  const submitHomeSearch = () => {
    const query = searchQuery.trim();
    if (!query) return;

    const params = new URLSearchParams({ q: query, from: "renter" });
    if (usingCurrentLocation) params.set("source", "location");
    router.push(`/search?${params.toString()}`);
  };

  const clearExploreFilters = () => {
    setLocationFilter("");
    setTypeFilter("Any Type");
    setPriceFilter("Any Price");
    setBedroomFilter("Any");
    setBathroomFilter("Any");
    setListingPage(1);
  };

  return (
    <main className="min-h-svh bg-white text-black">
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 w-px"
        style={{ height: threshold }}
      />
      <section className="relative min-h-[590px] bg-black text-white">
        <Image
          src={heroImage}
          alt={t("renterDashboard.overview.heroImageAlt")}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/60" />

        <header
          className={`fixed inset-x-0 top-0 z-50 transition-[height,background-color] duration-300 ease-out ${scrolled ? "nav-surface h-16 text-black" : "h-20 bg-transparent text-white lg:h-24"}`}
        >
          <div className="mx-auto grid h-full w-[calc(100%-2.5rem)] max-w-[1562px] grid-cols-[auto_1fr_auto] items-center gap-4 sm:w-[calc(100%-3rem)] lg:w-[calc(100%-5.5rem)] lg:grid-cols-[1fr_auto_1fr] lg:gap-10 xl:w-[calc(100%-6.5rem)]">
            <Link
              href="/renter-dashboard"
              aria-label={t("renterDashboard.overview.dashboardAriaLabel")}
              className={`shrink-0 transition-[filter] duration-300 ${scrolled ? "" : "invert"}`}
            >
              <Wordmark height={scrolled ? 38 : 48} />
            </Link>
            <nav className="hidden items-center gap-5 justify-self-center text-sm font-medium lg:flex xl:gap-7">
              {RENTER_NAV_GROUPS.map((group) => (
                <RenterNavDropdown
                  key={group.labelKey}
                  group={group}
                  open={openNavMenu === group.labelKey}
                  onToggle={() =>
                    setOpenNavMenu((current) =>
                      current === group.labelKey ? null : group.labelKey,
                    )
                  }
                  onOpen={() => setOpenNavMenu(group.labelKey)}
                  onClose={() => setOpenNavMenu(null)}
                />
              ))}
              <Link
                href="/renter-dashboard/messages"
                className="relative inline-flex items-center transition-opacity hover:opacity-60"
              >
                {t("renterDashboard.nav.messages")}
                {unreadMessageCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-3.5 flex size-4 items-center justify-center rounded-full text-[0.55rem] font-bold ${scrolled ? "bg-black text-white" : "bg-white text-black"}`}
                  >
                    {unreadMessageCount}
                  </span>
                )}
              </Link>
            </nav>
            <div className="flex items-center gap-2 justify-self-end sm:gap-4">
              <LanguageSwitcher inverse={!scrolled} openOnHover />
              <CurrencySelector inverse={!scrolled} openOnHover />
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={
                  unreadNotificationCount > 0
                    ? t("renterDashboard.notificationsAriaUnread", {
                        count: unreadNotificationCount,
                      })
                    : t("renterDashboard.notificationsAria")
                }
                aria-expanded={notifOpen}
                className={`relative flex size-11 items-center justify-center rounded-full transition-colors ${scrolled ? "hover:bg-black/[0.055]" : "hover:bg-white/10"}`}
              >
                <Bell className="size-5" />
                {unreadNotificationCount > 0 ? (
                  <span
                    className={`absolute top-1 right-1 flex size-4 items-center justify-center rounded-full text-[0.55rem] font-bold ${scrolled ? "bg-black text-white" : "bg-white text-black"}`}
                  >
                    {unreadNotificationCount}
                  </span>
                ) : null}
              </button>
              <NotificationsDrawer
                open={notifOpen}
                filter={notifFilter}
                onClose={() => setNotifOpen(false)}
                onFilterChange={setNotifFilter}
              />
              <div
                ref={profileMenuRef}
                className="relative"
                onMouseEnter={() => setProfileOpen(true)}
                onMouseLeave={() => setProfileOpen(false)}
                onFocus={() => setProfileOpen(true)}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setProfileOpen(false);
                }}
              >
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex h-12 items-center gap-2 rounded-full pl-1 sm:pr-2"
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                >
                  <Image
                    src={julienProfile}
                    alt="Julien Mugisha"
                    className={`size-10 rounded-full object-cover ring-2 ${scrolled ? "ring-black/10" : "ring-white/25"}`}
                  />
                  <span className="hidden text-sm font-medium sm:block">
                    Julien
                  </span>
                  <ChevronDown
                    className={`hidden size-4 transition-transform sm:block ${profileOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {profileOpen ? <ProfileMenu /> : null}
              </div>
            </div>
          </div>
        </header>

        <div className="relative z-10 mx-auto flex min-h-[590px] max-w-[1040px] flex-col items-center justify-center px-5 pt-20 text-center lg:pt-24">
          <h1 className="font-bricolage text-[clamp(2.8rem,6vw,5.5rem)] leading-[0.94] font-medium tracking-[-0.055em]">
            {t("renterDashboard.overview.heroTitle")}
          </h1>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitHomeSearch();
            }}
            className="mt-9 flex w-full max-w-[900px] flex-col overflow-hidden rounded-[1.35rem] bg-white text-black shadow-[0_24px_70px_rgba(0,0,0,0.28)] sm:h-16 sm:flex-row sm:rounded-full"
          >
            <div className="relative flex min-w-0 flex-1 items-center">
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={locationLoading}
                aria-label={t("hero.search.useCurrentLocation")}
                title={t("hero.search.useCurrentLocation")}
                className="text-carbon-400 ml-3 flex size-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-black/[0.055] hover:text-black disabled:opacity-40"
              >
                <MapPin aria-hidden="true" className="size-5" />
              </button>
              <input
                type="search"
                aria-label={t("renterDashboard.overview.searchAria")}
                placeholder={t("renterDashboard.overview.searchPlaceholder")}
                value={searchQuery}
                onChange={(event) => {
                  setUsingCurrentLocation(false);
                  setSearchQuery(event.target.value);
                }}
                style={{ border: 0, boxShadow: "none", outline: "none" }}
                className="h-16 min-w-0 flex-1 appearance-none border-0 bg-transparent px-4 text-sm shadow-none ring-0 outline-none placeholder:text-black/35 focus:border-0 focus:shadow-none focus:ring-0 focus:outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-none sm:text-base [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
              />
            </div>
            <button
              type="button"
              onClick={toggleVoiceSearch}
              aria-label={
                listening
                  ? t("hero.search.stopVoiceSearch")
                  : t("hero.search.startVoiceSearch")
              }
              title={
                listening
                  ? t("hero.search.stopListening")
                  : t("hero.search.searchByVoice")
              }
              className={`my-2 flex size-12 shrink-0 items-center justify-center rounded-full bg-transparent transition-colors ${listening ? "text-red-600" : "text-black/55 hover:text-black"}`}
            >
              <Mic className="size-5" />
            </button>
            <button
              type="submit"
              disabled={!searchQuery.trim()}
              aria-label={t("hero.search.search")}
              className="m-2 flex h-12 items-center justify-center rounded-full bg-black px-6 text-white transition-opacity hover:opacity-75 disabled:pointer-events-none disabled:opacity-35"
            >
              <Search className="size-5" />
            </button>
          </form>
        </div>
      </section>

      <section
        id="explore-homes"
        className="mx-auto w-[calc(100%-2.5rem)] max-w-[1562px] scroll-mt-16 py-12 sm:w-[calc(100%-3rem)] lg:w-[calc(100%-5.5rem)] lg:py-16 xl:w-[calc(100%-6.5rem)]"
      >
        <div className="flex flex-col gap-6 border-b border-black/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-bricolage text-3xl font-medium tracking-[-0.04em] sm:text-4xl">
              {t("renterDashboard.overview.exploreTitle")}
            </h2>
          </div>
          <Link
            href="/renter-dashboard/properties"
            className="font-bricolage border-carbon-900 text-carbon-900 hover:bg-muted inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border px-5 text-base font-medium transition-colors duration-150 lg:self-auto"
          >
            {t("renterDashboard.overview.viewAllProperties")}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <div className="mt-7 grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[minmax(250px,1.5fr)_repeat(4,minmax(135px,0.7fr))]">
          <FilterTextField
            label={t("renterDashboard.overview.filters.location")}
            placeholder={t("renterDashboard.overview.filters.locationPlaceholder")}
            value={locationFilter}
            onChange={(value) => {
              setLocationFilter(value);
              setListingPage(1);
            }}
          />
          <FilterSelect
            label={t("renterDashboard.overview.filters.propertyType")}
            value={typeFilter}
            options={["Any Type", "House", "Apartment", "Villa", "Land"]}
            optionLabels={{
              "Any Type": t("renterDashboard.overview.filters.anyType"),
              House: t("renterDashboard.overview.filters.house"),
              Apartment: t("renterDashboard.overview.filters.apartment"),
              Villa: t("renterDashboard.overview.filters.villa"),
              Land: t("renterDashboard.overview.filters.land"),
            }}
            onChange={(value) => {
              setTypeFilter(value);
              setListingPage(1);
            }}
          />
          <FilterSelect
            label={t("renterDashboard.overview.filters.priceRange")}
            value={priceFilter}
            options={[
              "Any Price",
              "Under USD 500",
              "USD 500–1,000",
              "USD 1,000–2,000",
              "Above USD 2,000",
            ]}
            optionLabels={{
              "Any Price": t("renterDashboard.overview.filters.anyPrice"),
              "Under USD 500": formatCurrencyRange(null, 500, displayCurrency),
              "USD 500–1,000": formatCurrencyRange(500, 1000, displayCurrency),
              "USD 1,000–2,000": formatCurrencyRange(
                1000,
                2000,
                displayCurrency,
              ),
              "Above USD 2,000": formatCurrencyRange(
                2000,
                null,
                displayCurrency,
              ),
            }}
            onChange={(value) => {
              setPriceFilter(value);
              setListingPage(1);
            }}
          />
          <FilterSelect
            label={t("renterDashboard.overview.filters.bedrooms")}
            value={bedroomFilter}
            options={["Any", "1", "2", "3", "4+"]}
            optionLabels={{ Any: t("renterDashboard.overview.filters.any") }}
            onChange={(value) => {
              setBedroomFilter(value);
              setListingPage(1);
            }}
          />
          <FilterSelect
            label={t("renterDashboard.overview.filters.bathrooms")}
            value={bathroomFilter}
            options={["Any", "1", "2", "3", "4+"]}
            optionLabels={{ Any: t("renterDashboard.overview.filters.any") }}
            onChange={(value) => {
              setBathroomFilter(value);
              setListingPage(1);
            }}
          />
        </div>

        {visibleListings.length ? (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {visibleListings.map((listing) => (
              <ListingCard
                key={listing.id}
                {...listing}
                period={t("featuredListings.perMonth")}
                href={`${listing.href}?from=renter`}
              />
            ))}
          </div>
        ) : (
          <div className="mt-7 rounded-3xl bg-black/[0.04] px-6 py-16 text-center">
            <Image
              src={emptyIllustration}
              alt={t("renterDashboard.overview.noResults.imageAlt")}
              className="mx-auto h-44 w-auto object-contain"
            />
            <h3 className="font-bricolage mt-5 text-2xl font-medium">
              {t("renterDashboard.overview.noResults.title")}
            </h3>
            <p className="text-carbon-500 mt-3 text-sm">
              {t("renterDashboard.overview.noResults.description")}
            </p>
            <button
              type="button"
              onClick={clearExploreFilters}
              className="font-bricolage mt-6 inline-flex h-11 items-center rounded-full bg-black px-6 text-sm font-medium text-white"
            >
              {t("renterDashboard.overview.noResults.clearFilters")}
            </button>
          </div>
        )}
        {filteredListings.length === listings.length ? (
          <nav
            aria-label={t("renterDashboard.overview.pagination.ariaLabel")}
            className="mt-12 flex items-center justify-center gap-2"
          >
            <button
              type="button"
              onClick={() => setListingPage((page) => Math.max(1, page - 1))}
              disabled={listingPage === 1}
              aria-label={t("renterDashboard.overview.pagination.previous")}
              className="flex size-11 items-center justify-center rounded-full border border-black/15 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowLeft className="size-4" />
            </button>
            {[1, 2, 3].map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setListingPage(page)}
                aria-current={listingPage === page ? "page" : undefined}
                className={`flex size-11 items-center justify-center rounded-full text-sm font-medium transition-colors ${listingPage === page ? "bg-black text-white" : "border border-black/15 hover:bg-black/[0.05]"}`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setListingPage((page) => Math.min(3, page + 1))}
              disabled={listingPage === 3}
              aria-label={t("renterDashboard.overview.pagination.next")}
              className="flex size-11 items-center justify-center rounded-full border border-black/15 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowRight className="size-4" />
            </button>
          </nav>
        ) : null}

        <TrendingLocations audience="renter" variant="embedded" />

        <section className="mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-bricolage text-3xl font-medium tracking-[-0.04em] sm:text-4xl">
                {t("renterDashboard.overview.favourites.title")}
              </h2>
              <p className="text-carbon-500 mt-3 text-sm">
                {t("renterDashboard.overview.favourites.subtitle")}
              </p>
            </div>
            <Link
              href="/renter-dashboard/saved"
              className="font-bricolage border-carbon-900 text-carbon-900 hover:bg-muted inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors duration-150"
            >
              {t("renterDashboard.overview.favourites.viewAll")}{" "}
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
          {savedListings.length === 0 ? (
            <p className="text-carbon-500 mt-8 rounded-2xl bg-black/[0.04] px-6 py-8 text-sm">
              {t("renterDashboard.overview.favourites.empty")}
            </p>
          ) : null}
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {savedListings.slice(0, 3).map((listing) => (
              <Link
                key={`saved-${listing.id}`}
                href={`/properties/${listing.id}?from=renter`}
                className="flex min-w-0 items-center gap-4 rounded-2xl bg-black/[0.04] p-3 transition-colors hover:bg-black/[0.07]"
              >
                <Image
                  src={listingImage(listing.id)}
                  alt=""
                  className="size-24 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <h3 className="font-bricolage truncate font-medium">
                    {listing.title}
                  </h3>
                  <p className="text-carbon-500 mt-1 truncate text-sm">
                    {listing.location}
                  </p>
                  <p className="mt-3 text-sm font-medium">
                    {listing.currency} {listing.price.toLocaleString()} ·{" "}
                    {t("featuredListings.perMonth")}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-20 grid gap-5 lg:grid-cols-2">
          <RenterActivityCard
            icon={CalendarDays}
            title={t("renterDashboard.overview.activity.visitsTitle")}
            description={
              upcomingVisits.length
                ? t("renterDashboard.overview.activity.visitsCount", {
                    count: upcomingVisits.length,
                  })
                : t("renterDashboard.overview.activity.visitsDescription")
            }
            property={
              nextVisit?.title ||
              t("renterDashboard.overview.activity.visitsNone")
            }
            update={
              nextVisit
                ? [
                    formatVisitWhen(
                      locale,
                      nextVisit.startsAt,
                      nextVisit.date,
                      nextVisit.time,
                    ),
                    t(
                      `renterDashboard.overview.activity.visitStatus.${nextVisit.status}`,
                    ),
                  ].join(" · ")
                : t("renterDashboard.overview.activity.visitsNoneHint")
            }
            href="/renter-dashboard/visits"
            action={t("renterDashboard.overview.activity.visitsAction")}
          />
          <RenterActivityCard
            icon={FileCheck2}
            title={t("renterDashboard.overview.activity.applicationsTitle")}
            description={t(
              "renterDashboard.overview.activity.applicationsDescription",
            )}
            property={
              latestApplication?.title ||
              t("renterDashboard.overview.activity.applicationsNone")
            }
            update={
              latestApplication
                ? APPLICATION_STATUS_KEYS[latestApplication.status]
                  ? t(
                      `renterDashboard.applicationsList.statusLabels.${APPLICATION_STATUS_KEYS[latestApplication.status]}`,
                    )
                  : latestApplication.status
                : t("renterDashboard.overview.activity.applicationsNoneHint")
            }
            href={
              latestApplication
                ? `/renter-dashboard/applications/${latestApplication.id}`
                : "/renter-dashboard/applications"
            }
            action={t("renterDashboard.overview.activity.applicationsAction")}
          />
        </section>

        <section className="mt-20 grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.75fr)]">
          <article className="relative overflow-hidden rounded-[2rem] bg-black px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-12 lg:py-12">
            <div className="relative z-10">
              <h2 className="font-bricolage text-3xl font-medium tracking-[-0.04em] sm:text-4xl">
                {t("renterDashboard.overview.ctaRequest.title")}
              </h2>
              <p className="mt-4 max-w-2xl text-white/60">
                {t("renterDashboard.overview.ctaRequest.description")}
              </p>
            </div>
            <Link
              href="/renter-dashboard/saved-searches?tab=requests"
              className="font-bricolage relative z-10 mt-7 inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 font-medium text-black transition-opacity hover:opacity-80 lg:mt-0"
            >
              {t("renterDashboard.overview.ctaRequest.action")}{" "}
              <ArrowUpRight className="size-4" />
            </Link>
            <div className="pointer-events-none absolute -right-12 -bottom-28 size-72 rounded-full border border-white/15" />
          </article>

          <article className="flex min-h-64 flex-col items-center justify-center rounded-[2rem] border border-dashed border-black/25 px-7 py-10 text-center">
            <BriefcaseBusiness className="size-8" strokeWidth={1.6} />
            <h2 className="font-bricolage mt-6 text-2xl font-medium tracking-[-0.03em]">
              {t("renterDashboard.overview.ctaAgent.title")}
            </h2>
            <p className="text-carbon-500 mt-3 max-w-xs text-sm leading-6">
              {t("renterDashboard.overview.ctaAgent.description")}
            </p>
            <Link
              href="/register"
              className="font-bricolage border-carbon-900 text-carbon-900 hover:bg-muted mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors duration-150"
            >
              {t("renterDashboard.overview.ctaAgent.action")}{" "}
              <ArrowUpRight className="size-4" />
            </Link>
          </article>
        </section>
      </section>
    </main>
  );
}

function RenterNavDropdown({
  group,
  open,
  onToggle,
  onOpen,
  onClose,
}: {
  group: (typeof RENTER_NAV_GROUPS)[number];
  open: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="relative"
      onMouseEnter={onOpen}
      onMouseLeave={onClose}
      onFocus={onOpen}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onClose();
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative inline-flex items-center gap-1.5 transition-opacity hover:opacity-60"
      >
        {t(group.labelKey)}
        <ChevronDown
          className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? (
        <div className="absolute top-full left-1/2 z-50 w-64 -translate-x-1/2 pt-[0.8rem]">
          <div
            role="menu"
            className="overflow-hidden rounded-2xl bg-white p-2 text-black shadow-[0_24px_70px_rgba(0,0,0,0.24)]"
          >
            {group.links.map(([labelKey, href]) => (
              <Link
                key={labelKey}
                href={href}
                role="menuitem"
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-normal transition-colors hover:bg-black/[0.055] focus:bg-black/[0.055] focus:outline-none"
              >
                {t(labelKey)}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProfileMenu() {
  const { t } = useTranslation();
  return (
    <div className="absolute top-full right-0 z-50 w-[290px] pt-3">
      <div
        role="menu"
        className="overflow-hidden rounded-2xl bg-white text-black shadow-[0_24px_70px_rgba(0,0,0,0.24)]"
      >
        <div className="border-b border-black/10 px-5 py-5">
          <p className="font-bricolage text-lg font-medium">Julien Mugisha</p>
          <p className="text-carbon-500 mt-0.5 text-sm">renter@gmail.com</p>
        </div>
        <div className="p-2">
          {PROFILE_LINKS.map(([labelKey, href]) => (
            <Link
              key={labelKey}
              href={href}
              role="menuitem"
              className="flex h-11 w-full items-center rounded-xl px-3 text-left text-sm transition-colors hover:bg-black/[0.055]"
            >
              {t(labelKey)}
            </Link>
          ))}
        </div>
        <div className="border-t border-black/10 p-2">
          <Link
            href="/login"
            role="menuitem"
            onClick={() => void logout()}
            className="flex h-11 items-center rounded-xl px-3 text-sm hover:bg-black/[0.055]"
          >
            {t("renterDashboard.profileMenu.logOut")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function FilterTextField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="md:col-span-2 xl:col-span-1">
      <span className="text-carbon-900 mb-2 block text-sm font-medium">
        {label}
      </span>
      <span className="catalogue-location-filter flex items-center gap-2 px-4">
        <Search aria-hidden="true" className="text-carbon-500 size-4" />
        <input
          type="search"
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          style={{ boxShadow: "none", outline: "none" }}
          className="catalogue-filter-control min-w-0 flex-1 appearance-none border-0 bg-transparent text-sm shadow-none ring-0 outline-none placeholder:text-black/35 focus:ring-0 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <VoiceInputButton onTranscript={onChange} />
      </span>
    </label>
  );
}

function FilterSelect({
  label,
  value,
  options,
  optionLabels = {},
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  optionLabels?: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      <span className="text-carbon-900 mb-2 block text-sm font-medium">
        {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="catalogue-filter-control text-carbon-900 h-12 w-full appearance-none rounded-full border-0 bg-white pr-11 pl-4 text-sm font-medium shadow-[0_8px_24px_rgba(0,0,0,0.06)] ring-0 outline-none focus:ring-0"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {optionLabels[option] ?? option}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-black/55" />
      </span>
    </label>
  );
}

function RenterActivityCard({
  icon: Icon,
  title,
  description,
  property,
  update,
  href,
  action,
}: {
  icon: typeof CalendarDays;
  title: string;
  description: string;
  property: string;
  update: string;
  href: string;
  action: string;
}) {
  return (
    <article className="rounded-[1.75rem] bg-black/[0.04] p-6 sm:p-8">
      <div className="flex items-start justify-between gap-5">
        <div>
          <h2 className="font-bricolage text-2xl font-medium tracking-[-0.03em]">
            {title}
          </h2>
          <p className="text-carbon-500 mt-2 text-sm">{description}</p>
        </div>
        <Icon className="size-5" />
      </div>
      <div className="mt-8 rounded-2xl bg-white p-5">
        <p className="font-bricolage font-medium">{property}</p>
        <p className="text-carbon-500 mt-2 flex items-center gap-2 text-sm">
          <Clock3 className="size-4" /> {update}
        </p>
      </div>
      <Link
        href={href}
        className="font-bricolage border-carbon-900 text-carbon-900 hover:bg-muted mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium transition-colors duration-150"
      >
        {action} <ArrowUpRight className="size-4" />
      </Link>
    </article>
  );
}
