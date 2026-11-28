/*
  YOUR PLACES — edit this list to update the map.

  Each place needs:
    name     the place's name
    type     "coffee" or "playground"
    lat, lng its location (right-click the spot in Google Maps to copy these)
    rating   1 to 5, or null if not rated yet
    review   a sentence or two
    visited  optional, e.g. "Nov 2026"

  Remember to keep the commas between places.
*/

const PLACES = [
  // ---------- Coffee shops ----------
  {
    name: "Blk 291 Yishun St 22 coffeeshop",
    type: "coffee",
    lat: 1.43623, lng: 103.83703,
    rating: 3,
    review: "Chee kueh and wanton mee are not bad.",
    visited: ""
  },
  {
    name: "Blk 461 Yishun Ave 6 coffeeshop",
    type: "coffee",
    lat: 1.42820, lng: 103.84990,
    rating: 3,
    review: "Basil King and OrangeRoaster char siew are not bad.",
    visited: ""
  },

  // ---------- Playgrounds ----------
  {
    name: "Swings park playground (Blk 291)",
    type: "playground",
    lat: 1.43734, lng: 103.83567,
    rating: 3,
    review: "Next to the Blk 291 coffeeshop.",
    visited: ""
  },
  {
    name: "Everspring Park playground",
    type: "playground",
    lat: 1.42745, lng: 103.85135,
    rating: 3,
    review: "Bug theme. Interesting, but a lot of ants.",
    visited: ""
  }
];
