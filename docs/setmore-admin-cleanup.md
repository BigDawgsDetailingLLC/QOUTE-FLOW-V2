# Setmore Admin UI Cleanup Checklist

Do this once in the Setmore admin UI at https://app.setmore.com/ to remove the drift between your Setmore service catalog and the canonical `docs/setmore-services.md`. After this, the routing in `server.js` runs against a clean catalog and no more "duplicate service" warnings will appear in the server log.

**Skip anything you're not sure about** — the router still works even if you leave duplicates or old services in place; it just picks the first match and logs a warning. Delete only what you're confident is stale.

## Live catalog snapshot

Backup of your Setmore catalog as it was on 2026-08-22 is in `scratchpad/setmore_backup_*/services.json`. If you delete something and later want it back, that file has every field to re-create it manually.

## Step 1 — Delete duplicate auto packages (4 services)

Each of these has an identical (or near-identical) sibling on Setmore. Keep the one whose duration matches canonical.

| Delete | Why | Keep instead |
|---|---|---|
| **Standard Detail** — the 120min copy that's a straight duplicate | 2 copies exist with the same name and price | keep the other Standard Detail (120min, $179) |
| **Signature Detail** — the 150min version | Canonical says 180min. Two Signature Details exist. | keep the 180min Signature Detail ($249) |
| **Elite Detail (Top Dawg)** | Duplicate of Elite Detail with wrong duration | keep Elite Detail (240min, $379) |
| **Complete Interior Detail** | Duplicate of Complete Interior at different price ($139 vs $129) | keep Complete Interior (90min, $129) |

## Step 2 — Delete stale menu items (13 services)

These look like leftovers from your previous service menu. None are referenced by the quote flow. Verify none have future bookings before deleting.

- Boat LVL 2 correction.
- Boat Shine & Protect
- Standard Exterior
- Decon Wash & Seal
- Big Dawgs Signature - Truck/SUV (XL)
- Specialty (RV, Motor home, Boats, Dealership, Fleet)
- Full Maintenance Detail
- Marine Ceramic / Restoration
- Deep Interior Detail
- Exterior Maintenance
- Interior Maintenance
- RV Exterior Wash — cost $0, looks like abandoned draft
- RV Oxidization Removal & Ceramic coating — misspelled, cost $0, abandoned draft

## Step 3 — Keep as-is (customer-facing menu, not touched by the quote flow)

Leave these alone. They're your booking-page menu extras:

- The Shield (2-Year Ceramic Coating) — $399
- The Armor (5-Year Ceramic Coating) — $599
- The Vault (7-Year Ceramic Coating) — $899
- All 9 `Upgrade:` items (Headlight Restoration, Trim & Plastic Restore, One-Step Polish, Clay Bar & Decon Treatment, Spray Ceramic Sealant, Engine Bay, Leather Recondition, Headliner Cleaning)
- All `Add-On:` items (Pet Hair Removal, Trash-Out, Hard-Water Spot Removal, Odor / Ozone, Carpet Shampoo, Biohazard / Fluid Cleanup)
- Multi-Stage Paint Correction (Quoted on Arrival)

## Step 4 — Verify these canonical services are named exactly right

The router matches by **exact service_name** (case-insensitive). If any of these get renamed, update the map at the top of `/api/setmore/book` in `server.js` too. Current names on Setmore:

| Quiz outputs | Setmore service_name (must match exactly) |
|---|---|
| Express Exterior | Express Exterior |
| Exterior Decon | Exterior Decon |
| Complete Interior | Complete Interior |
| Deep Interior Restore | Deep Interior Restore |
| Exterior Restore | Exterior Restore |
| Standard | Standard Detail |
| Signature | Signature Detail |
| Elite | Elite Detail |
| Any auto `<pkg> + Ceramic Coating` | Ceramic Coating — Auto |
| Any boat combo | Boat — Custom Quoted Appointment |
| Any boat `<pkg> + Ceramic Coating` | Boat — Ceramic Coating (Exterior) |
| Any RV recommendation | RV — Custom Quoted Appointment |
| Any RV `<pkg> + Ceramic Coating` | RV — Ceramic Coating |
| Custom Hand Quote · Assistance Request | Fleet Consultation |

All 64 possible quiz outputs currently route correctly against the live catalog (verified 2026-08-22).

## Optional — Boat / RV starting-at price display

Your boat services on Setmore currently display low per-foot rates as flat prices — customers see `$8`, `$12`, `$18` etc., which reads as absurdly cheap. If you want the Setmore booking menu to look honest:

- Update `Boat — Wash & Protect` cost from `$8` → `$200`
- Update `Boat — Cleaner Wax` cost from `$18` → `$425`
- Update `Boat — Polish & Seal` cost from `$29` → `$700`
- Update `Boat — Cut, Polish, Seal` cost from `$43` → `$1050`
- Update `Boat — Interior Wipe Down` cost from `$6` → `$150`
- Update `Boat — Full Interior` cost from `$12` → `$300`
- Update `Boat — Interior Deep Clean` cost from `$20` → `$500`
- Update `Boat — Full Interior Restore` cost from `$30` → `$750`
- Update `Boat — Interior Ceramic Seal` cost from `$10` → `$250`
- Update `RV — Wash & Seal` cost from `$9` → `$225`
- Update `RV — Full Exterior Detail` cost from `$18` → `$450`
- Update `RV — Oxidation Removal` cost from `$26` → `$650`

These "starting at" prices match the canonical catalog and match what the quiz shows customers on the recommendation screen. Description field on each service should also mention "priced per foot — final quote confirmed after inspection".

## Once done

The server log should stop printing `[setmore router] N duplicate services named "X"` lines and route every quote-flow submit cleanly to its intended service.
