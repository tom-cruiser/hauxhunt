"use client";

import { useEffect, useState } from "react";
import type { MockListing } from "@/data/hero-search-demo";
import { fetchListings } from "@/lib/api/listings";

let cached: Promise<MockListing[]> | null = null;

function loadRentals() {
  cached ??= fetchListings()
    .then((listings) =>
      listings.filter((listing) => (listing.purpose ?? "rent") === "rent"),
    )
    .catch((error) => {
      cached = null;
      throw error;
    });
  return cached;
}

/**
 * Live listing counts for the home page. `null` until loaded (or if the API
 * is unreachable), so callers can hide a number rather than invent one.
 */
export function useListingStats() {
  const [listings, setListings] = useState<MockListing[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadRentals()
      .then((data) => {
        if (!cancelled) setListings(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    /** Same rule as the search page's type filter, so the count matches the click. */
    countByType(typeLabel: string) {
      return listings
        ? listings.filter((listing) => listing.typeLabel === typeLabel).length
        : null;
    },
    countByPlace(place: string) {
      const needle = place.toLowerCase();
      return listings
        ? listings.filter((listing) =>
            listing.location.toLowerCase().includes(needle),
          ).length
        : null;
    },
  };
}
