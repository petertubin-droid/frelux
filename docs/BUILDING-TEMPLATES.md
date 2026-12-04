# Building templates

The house and building templates behind the room-based calculators (painting,
screeding, tiling, plaster, concrete and the rest). Code:
`src/lib/measurement/building-presets.ts`, with the extra non-residential
programmes in `building-type-catalogue.ts`.

## What a template is

A template is a complete, editable room set for a building type in a market's
own housing culture: bedrooms, reception, kitchen, wet rooms, circulation. Every
dimension is stored in metres and converted to the market's display unit when it
is seeded into a calculator, so a Nigerian user sees feet and a British user
sees metres.

Each market maps to a housing profile, and every profile is filled to 45 types
by adding catalogue programmes after the hand-written ones.

## Every template is ensuite

Bedrooms in this product are ensuite, and family homes keep one visitors'
toilet. That is not a per-template choice any more: `withEnsuiteBaths` runs over
every profile, drops the pooled "Toilet & Bath" rows, and rebuilds them as

- one ensuite per bedroom, at 2.4 by 1.8 m for the master and 2.0 by 1.5 m for
  the others, carrying the bedroom's own quantity so three identical bedrooms
  get three identical ensuites
- one visitors' toilet at 1.8 by 1.4 m wherever the template has a parlour,
  living room or dining space

A building with no bedroom (shop, office, warehouse) is returned untouched, so
no wet rooms are invented for it. A mixed-use block does have flats above the
shops, and keeps its ensuites.

## Every floor is costed

A multi-storey template carries `storeys`, and `assignFloors` puts each room on
one:

- ground floor takes the reception, dining, kitchen, store and circulation
- bedrooms and their ensuites are spread over the upper storeys in the order
  they are listed, so the master lands upstairs where a duplex puts it

`presetFloorBreakdown` returns rooms and area per floor, which is what lets a
cost be shown floor by floor instead of as one number that hides the upstairs.

## Blocks of flats: tenant houses

A rental block is described as **one flat plus the shared circulation**, with
`storeys`, `units` and `unitsPerFloor` stating how many times it repeats. The
takeoff then multiplies the flat's rooms by the number of flats and counts the
staircase once, which is what makes a six-flat block cost six kitchens rather
than one.

| Template               | Flats | Floors | Arrangement                 |
| ---------------------- | ----- | ------ | --------------------------- |
| 4 x 2 Bedroom Flats    | 4     | 2      | 2 per floor                 |
| 6 x 2 Bedroom Flats    | 6     | 3      | 2 down, 2 middle, 2 up      |
| 8 x 2 Bedroom Flats    | 8     | 4      | 2 per floor                 |
| 6 x 1 Bedroom Flats    | 6     | 3      | 2 per floor                 |
| 4 x 3 Bedroom Flats    | 4     | 2      | 2 per floor                 |
| Room and Parlour Block | 8     | 2      | 4 per floor, shared passage |
| Boys' Quarters         | 1     | 1      | two rooms, shared kitchen   |

Sizes follow Nigerian practice: a two bedroom flat is about 70 to 85 m² gross, a
three bedroom about 100 to 115 m², a room-and-parlour unit about 25 m² with a
12 m² room, and a two room boys' quarters around 60 m² including its veranda.
The six-flat block is modelled on the common 11.8 by 23.1 m, 261 m² three-level
plan, and comes out at 161 m² per floor including the shared staircase.

These are West African templates, because that is where the tenant-house market
is. The other profiles keep their own stock: UK semis and terraces, US ranches
and colonials, Indian BHK flats.

## Tests

`building-presets.ensuite-floors.test.ts` holds the rules across all 32 markets:

- every bedroom in every residential template has an ensuite
- every home with a reception room has a visitors' toilet
- no building without bedrooms gains a wet room
- every storey of a multi-storey template has rooms, and a block reports area on
  every floor
- the six-flat block costs six of each flat room and one staircase
