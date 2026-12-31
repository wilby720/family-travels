import "@typespec/http";
import "@typespec/openapi";

using Http;

@service(#{ title: "Family Travels Domain Contract" })
namespace FamilyTravels;

enum TripSource {
  manual: "manual",
  googlePhotosTakeout: "google-photos-takeout",
}

model AllowlistEntry {
  email: string;
  displayName?: string;
  isAdmin: boolean;
  invitedBy: string;
  addedAt?: string;
}

model TravelGroup {
  id: string;
  name: string;
  description?: string;
  ownerEmails: string[];
  memberEmails: string[];
  createdByEmail: string;
  createdAt?: string;
  updatedAt?: string;
}

model Activity {
  id: string;
  title: string;
  date?: plainDate;
  location?: string;
  notes?: string;
  albumUrl?: url;
}

model Trip {
  id: string;
  groupId: string;
  title: string;
  startDate: plainDate;
  endDate: plainDate;
  locationName: string;
  latitude?: float64;
  longitude?: float64;
  summary?: string;
  albumUrl?: url;
  tags: string[];
  activities: Activity[];
  source: TripSource;
  importHash?: string;
  createdByEmail: string;
  createdAt?: string;
  updatedAt?: string;
}

model TripDraft {
  title: string;
  startDate: plainDate;
  endDate: plainDate;
  locationName: string;
  latitude?: float64;
  longitude?: float64;
  summary?: string;
  albumUrl?: url;
  tags: string[];
  activities: Activity[];
  source: TripSource;
  importHash?: string;
}

model TripImportBatch {
  version: "1";
  generatedAt: string;
  source: TripSource;
  trips: TripDraft[];
}

@route("/contract")
interface DomainRegistry {
  @get @route("/allowlist") listAllowlist(): AllowlistEntry[];
  @get @route("/groups") listGroups(): TravelGroup[];
  @get @route("/trips") listTrips(): Trip[];
  @post @route("/import") importTrips(@body batch: TripImportBatch): TripImportBatch;
}
