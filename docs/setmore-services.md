# Setmore Services Catalog — Big Dawgs Detailing

Reference catalog of every Setmore service that mirrors the quote flow's recommendations. Durations are in **minutes** (Logan's Setmore is configured that way). Prices are the "starting at" number.

**HubSpot integration status:** live via HubSpot Forms API. Portal ID `245895086`. Form GUID `d86a43ad-c65d-48ca-818a-9b025d43347d`. Notification email → `leads@bigdawgsdetailing.us`.

**Setmore API status:** pending — Logan is emailing `api@setmore.com` to request access. Once approved, Setmore returns a refresh token; use OAuth 2.0 at `https://developer.setmore.com/api/v1/o/oauth2/token?refreshToken=...` to get an access token, then pass as `Authorization: Bearer <token>` on all requests.

**How the quote flow routes to a Setmore service.** `server.js` (`/api/setmore/book`) takes the quiz's `A.finalPkgName` and does a **case-insensitive substring match** against `service_name` from Setmore's service list: `services.find(s => s.service_name.toLowerCase().includes(pkg.toLowerCase()))`. If nothing matches, it falls back to the **first service** in the account (silent misroute). That means every possible `A.finalPkgName` value must be found as a substring inside exactly one Setmore service name, or it needs to route to a purpose-built catch-all. Auto packages match cleanly. Boat combos (e.g. `"Wash & Protect + Basic Wipe Down"`) and RV outputs (`"Wash and Seal"`, `"Full Exterior Detail"`, `"Oxidation Removal"`) do **not** match Setmore names one-to-one and must resolve to the Custom Quoted Appointment catch-alls.

## Categories (6)

1. Auto Detail
2. Boat Detail
3. RV Detail
4. Add-Ons
5. Maintenance Plans
6. Fleet

## Services (50)

### Auto Detail (10)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| Express Exterior | 45 | 89 | Foam wash and hand dry. Wheels, tires, and wheel wells cleaned. Windows and door jambs. Tire dressing applied. Cars $89 — trucks $99, vans $109. |
| Exterior Decon | 90 | 149 | Foam wash and hand dry. Clay bar decontamination. Iron and tar chemical removal. 6-month protective paint sealant. Cars $149 — trucks $169, vans $189. |
| Complete Interior | 90 | 129 | Full vacuum including seats and carpet. All hard surfaces wiped and dressed. Interior windows. Door panels and center console. Cars $129 — trucks $149, vans $169. |
| Deep Interior Restore | 180 | 249 | Full vacuum + hot water extraction on carpet and cloth seats. Leather cleaned and conditioned. Professional odor treatment. Cars $249 — trucks $279, vans $309. |
| Exterior Restore | 180 | 279 | Foam wash, clay bar, iron decon. One-step machine polish. Swirls and light scratches knocked down. 6-month sealant. Cars $279 — trucks $319, vans $359. |
| Standard Detail | 120 | 179 | Full inside and outside. Foam wash, hand dry, wheels cleaned. Full interior vacuum and surface wipe-down. Windows inside and out. Tire dressing. Cars $179 — trucks $219, vans $249. |
| Signature Detail | 180 | 249 | Foam wash and hand dry. Clay bar and iron decon. 6-month sealant. Full interior vacuum, wipe-down, and dressing. Cars $249 — trucks $299, vans $339. |
| Elite Detail | 240 | 379 | Foam wash, clay bar, iron decon. One-step machine polish. 6-month sealant. Hot water extraction on interior carpets. Leather cleaned and conditioned. Engine bay. Cars $379 — trucks $449, vans $509. |
| Ceramic Coating — Auto | 360 | 399 | Starting at $399. Long-term paint protection. Final number depends on paint — quoted in person after inspection. |
| Paint Correction Consultation | 60 | 0 | Free in-person inspection for cars with visible swirls or scratches. Clear coat thickness determines what will and won't come out. |

### Auto — Symptom Add-Ons (5, stack on any auto package)

These are flat adders applied on top of an auto package price when the customer flags them in the symptom picker. Not standalone Setmore services — they get rolled into the total for a single Setmore appointment.

| Symptom | Add ($) | Bucket |
|---|---:|---|
| Pet hair or odor | +40 | Interior |
| Trash or clutter | +30 | Interior |
| Foggy or yellow headlights | +69 | Exterior |
| Faded grey plastic trim | +39 | Exterior |
| Water spots on paint or glass | +59 | Exterior |

### Boat Detail (11)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| Boat — Wash & Protect | 180 | 200 | Full wash, waterline scrub, spray sealant. Gelcoat still shines and beads. Starting at $8/ft — scales with length and boat type. |
| Boat — Cleaner Wax | 240 | 425 | One machine pass with a cleaner wax. Gelcoat that shines but no longer beads. Starting at $18/ft. |
| Boat — Polish & Seal | 360 | 700 | Machine polish, then sealed. Brings gloss back on dull, hazy gelcoat. Starting at $29/ft. |
| Boat — Cut, Polish, Seal | 480 | 1050 | Compound, polish, seal. Full oxidation reset for chalked gelcoat. Starting at $43/ft. Multi-day job for larger boats. *Quiz names this tier "Heavy Oxidation" internally — the Setmore service name must stay "Cut, Polish, Seal" for the substring router to hit it.* |
| Boat — Interior Wipe Down | 120 | 150 | Vinyl and surfaces wiped, floor blown and vacuumed. Starting at $6/ft. |
| Boat — Full Interior | 240 | 300 | Every surface. Vinyl cleaned and UV dressed. Flooring, cupholders, lockers. Starting at $12/ft. |
| Boat — Interior Deep Clean | 360 | 500 | Hand scrubbing on the vinyl, extraction on carpet. Removes mildew and set-in stains. Starting at $20/ft. |
| Boat — Full Interior Restore | 480 | 750 | Everything opens. Cubbies, lockers, under-seat, head and galley. Vinyl sealed. Starting at $30/ft. Multi-day for larger boats. |
| Boat — Ceramic Coating (Exterior) | 480 | 1100 | Long-term gelcoat protection. Starting at $45/ft — quoted in person after gelcoat inspection. (Quiz upsell range $45–65/ft.) |
| Boat — Interior Ceramic Seal | 240 | 250 | Ceramic on vinyl and interior gelcoat. Starting at $10/ft (quiz range $10–14/ft). |
| Boat — Custom Quoted Appointment | 480 | 0 | Catch-all for any boat lead after phone follow-up. Set actual duration and total when confirming. **Every boat combo from the quote flow routes here — the quiz emits combined names like `"Cleaner Wax + Normal Detail"` that no other Setmore service matches.** |

### Boat matrix mechanics (pricing rules the quiz applies before booking)

Boat quotes are not flat-priced — they're computed. The Setmore listing is a catch-all; the real number is derived by the quiz formula:

```
total = ( EXT_rate × type.e + INT_rate × type.i ) × ft × access.mult
minimum = $350
```

**Exterior rates ($/ft):** Wash & Protect `$8–11`, Cleaner Wax `$18–23`, Polish & Seal `$29–35`, Cut/Polish/Seal `$43–53`.

**Interior rates ($/ft):** Basic Wipe Down `$6–8`, Normal Detail `$12–15`, Deep Clean `$20–26`, Full Restore `$30–38`.

**Hull-type multipliers (Ext × / Int ×):**

| Hull type | Ext × | Int × |
|---|---:|---:|
| Pontoon or tritoon | 0.85 | 1.15 |
| Bowrider or deck boat | 1.00 | 1.00 |
| Center console or fishing | 1.00 | 0.85 |
| Wake or surf boat | 1.00 | 1.12 |
| Cuddy or walkaround | 1.05 | 1.22 |
| Express or cabin cruiser | 1.05 | 1.45 |
| Aluminum fishing boat | 0.70 | 0.75 |

**Access multipliers (applied to total):**

| Access | × |
|---|---:|
| On a trailer at customer's place | 1.00 |
| On a lift | 1.08 |
| In the water at a slip | 1.10 |

**Boat ceramic (exterior)** is length-aware in the quiz: starting at `$45–65/ft`. Setmore service stays "Boat — Ceramic Coating (Exterior)".

Boats over 45 ft short-circuit to a hand-quote — do not attempt to auto-book those.

### RV Detail (6)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| RV — Wash & Seal | 240 | 225 | Sidewalls, front cap, rear washed. Bugs removed. Windows cleaned. Spray sealant on sidewalls. $225 (under 25ft) to $420 (39-45ft). |
| RV — Full Exterior Detail | 480 | 450 | Wash and decontamination. Machine polish on sidewalls. Sealant applied. Wheels and wells cleaned. $450 (under 25ft) to $1000 (39-45ft). |
| RV — Oxidation Removal | 480 | 650 | Full compound, polish, seal. Cuts oxidation off the clear coat. $650 (under 25ft) to $1600 (39-45ft). Multi-day for larger rigs. |
| RV — Ceramic Coating | 480 | 599 | Long-term sidewall protection. Starting at $599 — quoted in person after inspection. |
| RV — Roof Clean & Condition | 60 | 175 | Roof washed, conditioned, seal condition reported back. $175 under 30ft / $225 over 30ft. Standalone or add-on. |
| RV — Custom Quoted Appointment | 480 | 0 | Catch-all for any RV lead after phone follow-up. Set actual duration and total when confirming. **Every RV lead from the quote flow routes here** — the quiz outputs `"Wash and Seal"`, `"Full Exterior Detail"`, or `"Oxidation Removal"`, none of which match a real Setmore RV service name as a substring one-to-one, so they'd misroute without this catch-all. |

### RV pricing bands (quiz-side, for reference)

RV quotes are computed from length band × condition track. The Setmore listing is a catch-all; real number comes from:

| Band | Wash | Wash & Seal | Full Exterior | Oxidation Removal |
|---|---|---|---|---|
| Under 25 ft | $175–225 | $225–290 | $450–600 | $650–850 |
| 26–32 ft | $200–260 | $260–320 | $560–720 | $850–1100 |
| 33–38 ft | $240–300 | $300–370 | $680–860 | $1050–1350 |
| 39–45 ft | $280–340 | $350–420 | $800–1000 | $1250–1600 |
| Over 45 ft | hand-quoted | hand-quoted | hand-quoted | hand-quoted |

**Roof adder** (rolled into total when the roof hasn't been done recently): `+$175` under 30 ft, `+$225` at 30 ft and over.

### Add-Ons (13)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| Bimini Top Cleaning | 60 | 95 | Both sides cleaned. $95–$175 depending on size and condition. |
| Boat Cover Cleaning | 60 | 85 | Full boat cover cleaned. $85–$150. |
| Clear Vinyl Enclosure Panels | 60 | 100 | Clear vinyl panels cleaned. $100–$160 depending on panel count. |
| Aft Deck / Swim Platform | 60 | 75 | Deep clean on aft deck or swim platform. $75–$150. |
| Interior Chrome & Stainless Polish | 60 | 150 | All interior chrome and stainless fittings polished. Starting at $6/ft. |
| Heavy Waterline / Scum Line | 60 | 150 | Extra scrub on brown/black rings along waterline. Starting at $6/ft. |
| Pontoon Logs — Acid Brighten | 120 | 350 | Acid brighten stained or chalky logs. Starting at $14/ft. |
| Pontoon Logs — Mirror Polish | 480 | 1200 | Multi-step polish to a mirror finish. Starting at $48/ft — all-day job. |
| Trailer Wash & Dress | 60 | 85 | Boat or RV trailer washed and dressed. $85–$150. |
| Engine / Outdrive Detail | 60 | 65 | Engine bay or outdrive cleaned and dressed. $65–$120. |
| RV Awnings | 60 | 45 | All awnings cleaned. $45–$150. |
| RV Foggy Windows / Skylights | 60 | 75 | Clarify foggy windows and skylights. $75–$150. |
| RV Slide Seal Treatment | 60 | 75 | Dry or cracking slide seals cleaned and conditioned. $75–$150. |

### Maintenance Plans (9)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| Auto Maintenance — Every 2 Weeks | 90 | 120 | Recurring bi-weekly detail. $120/visit. Enrolling saves 10% on initial detail. |
| Auto Maintenance — Monthly | 120 | 150 | Recurring monthly detail. Sweet spot for daily drivers. $150/visit. 10% off initial. |
| Auto Maintenance — Every 3 Months | 150 | 170 | Recurring quarterly reset. $170/visit — more work per visit. 10% off initial. |
| Boat Maintenance — Every 2 Weeks | 180 | 250 | Recurring bi-weekly boat maintenance. $250/visit. 10% off initial. |
| Boat Maintenance — Monthly | 240 | 300 | Recurring monthly boat maintenance. $300/visit. 10% off initial. |
| Boat Maintenance — Every 3 Months | 360 | 450 | Recurring quarterly boat reset. $450/visit. 10% off initial. |
| RV Maintenance — Every 2 Weeks | 180 | 250 | Recurring bi-weekly RV maintenance. $250/visit. 10% off initial. |
| RV Maintenance — Monthly | 240 | 300 | Recurring monthly RV maintenance. $300/visit. 10% off initial. |
| RV Maintenance — Every 3 Months | 360 | 450 | Recurring quarterly RV reset. $450/visit. 10% off initial. |

### Fleet (1)

| Name | Duration (min) | Price ($) | Description |
|---|---:|---:|---|
| Fleet Consultation | 30 | 0 | On-site walk-through for fleet accounts (2+ vehicles). Free — always ends in a real proposal. |

## Quote-flow → Setmore service mapping

`submitLead()` posts `A.finalPkgName` to `/api/setmore/book`, which matches it against Setmore's service list using **case-insensitive substring match**. The Setmore side must be spelled so that the finalPkgName string appears as a substring of exactly one `service_name`. Anything ambiguous falls back to the first service in the account — a silent misroute.

| A.finalPkgName the quiz emits | Setmore service name (must contain this substring) | Match type |
|---|---|---|
| `Express Exterior` | Express Exterior | exact |
| `Exterior Decon` | Exterior Decon | exact |
| `Complete Interior` | Complete Interior | exact |
| `Deep Interior Restore` | Deep Interior Restore | exact |
| `Exterior Restore` | Exterior Restore | exact |
| `Standard` | Standard Detail | substring |
| `Signature` | Signature Detail | substring |
| `Elite` | Elite Detail | substring |
| `Express Exterior + Ceramic Coating` (any `<auto pkg> + Ceramic Coating`) | Ceramic Coating — Auto | substring on the trailing "Ceramic Coating" — this only works if there is no other Setmore service whose name also contains "Ceramic Coating" earlier alphabetically. **See "known misroute" below.** |
| Any boat exterior/interior combo (e.g. `Cleaner Wax + Normal Detail`, `Wash & Protect`, `+ Basic Wipe Down`) | Boat — Custom Quoted Appointment | catch-all |
| Any RV recommendation (`Wash and Seal`, `Full Exterior Detail`, `Oxidation Removal`) | RV — Custom Quoted Appointment | catch-all |
| Boat `<name> + Ceramic Coating` | Boat — Ceramic Coating (Exterior) | substring |
| RV `<name> + Ceramic Coating` | RV — Ceramic Coating | substring |
| `Custom Hand Quote` (over-45 boats/RVs, correction paint) | Fleet Consultation (generic consult slot) | catch-all |
| `Assistance Request` (from the "call me" pathway) | Fleet Consultation (generic consult slot) | catch-all |

### Known misroute risk

The router uses `.includes()`, first match wins. If Setmore returns services in an order where a boat/RV ceramic service comes back **before** the auto ceramic, an auto `<pkg> + Ceramic Coating` finalPkgName could substring-match a boat ceramic. Two mitigations:

1. **Prefer unique substrings** — keep the word `Auto`, `Boat`, or `RV` in each ceramic Setmore service name.
2. **Long-term** — tighten `server.js` to route by (a) an explicit vehicle-type field passed from the quiz, then (b) service-name match within that type. Router change is out of scope for the Cowork command; the command below fixes the Setmore side.
