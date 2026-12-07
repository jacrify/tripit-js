import { expect, test } from "bun:test";
import { TripIt } from "../src/tripit";

const website =
	"https://www.google.com/maps/dir/?api=1&origin=A%20B&destination=C&travelmode=walking&waypoints=D%7CE";
const existing = {
	uuid: "activity-1",
	trip_uuid: "trip-1",
	display_name: "Walk",
	supplier_url: website,
	notes: "Keep this route description",
	StartDateTime: {
		date: "2030-01-01",
		time: "10:00:00",
		timezone: "Australia/Melbourne",
	},
	EndDateTime: {
		date: "2030-01-01",
		time: "12:00:00",
		timezone: "Australia/Melbourne",
	},
	Address: { address: "1 Example Street", city: "Melbourne", country: "AU" },
	location_name: "Walk start",
};

function fixture() {
	const client = new TripIt({ username: "offline", password: "offline" });
	let payload: Record<string, unknown> = {};
	Object.assign(client, {
		apiGet: async () => ({ ActivityObject: structuredClone(existing) }),
		apiPost: async (_path: string, data: { ActivityObject: Record<string, unknown> }) => {
			payload = structuredClone(data.ActivityObject);
			return data;
		},
	});
	return {
		client,
		get payload() {
			return payload;
		},
	};
}

test("activity create sends the clickable website and notes before dated children", async () => {
	const f = fixture();
	await f.client.createActivity({
		tripId: "trip-1",
		displayName: "Walk",
		startDate: "2030-01-01",
		startTime: "10:00",
		endDate: "2030-01-01",
		endTime: "12:00",
		timezone: "Australia/Melbourne",
		address: "1 Example Street",
		locationName: "Walk start",
		website,
		notes: "Route notes",
	});
	expect(f.payload.supplier_url).toBe(website);
	expect(f.payload.notes).toBe("Route notes");
	expect(Object.keys(f.payload).slice(0, 5)).toEqual([
		"trip_uuid",
		"display_name",
		"supplier_url",
		"notes",
		"StartDateTime",
	]);
});

test("website-only update preserves notes, location and schedule and orders supplier_url correctly", async () => {
	const f = fixture();
	await f.client.updateActivity({
		id: existing.uuid,
		website: "https://example.com/new-route",
	});
	expect(f.payload.supplier_url).toBe("https://example.com/new-route");
	for (const key of [
		"notes",
		"StartDateTime",
		"EndDateTime",
		"Address",
		"location_name",
	] as const) {
		expect(f.payload[key]).toEqual(existing[key]);
	}
	expect(Object.keys(f.payload).slice(0, 6)).toEqual([
		"uuid",
		"trip_uuid",
		"display_name",
		"supplier_url",
		"notes",
		"StartDateTime",
	]);
});

test("unrelated updates preserve the exact website including query parameters", async () => {
	const f = fixture();
	await f.client.updateActivity({
		id: existing.uuid,
		displayName: "Renamed walk",
	});
	expect(f.payload.supplier_url).toBe(website);
	expect(f.payload.notes).toBe(existing.notes);
	expect(f.payload.display_name).toBe("Renamed walk");
});

test("explicit empty notes can still clear the description", async () => {
	const f = fixture();
	await f.client.updateActivity({ id: existing.uuid, notes: "" });
	expect(f.payload.notes).toBe("");
	expect(f.payload.supplier_url).toBe(website);
});
