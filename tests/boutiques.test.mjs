import test from "node:test";
import assert from "node:assert/strict";
import { shops, boutiqueAt, brandName } from "../scripts/data/boutiques.js";
import { NIGHT_CITY_LOCATIONS } from "../scripts/data/locations.js";
import { matchesPlace } from "../scripts/state/map-data.js";
import { collectionOf, stockFor } from "../scripts/state/boutique-stock.js";
import { purchase, canShop, previewState } from "../scripts/state/boutique-purchase.js";

const pin = { name: "Jinguji", id: "nc-jinguji", authorId: "system" };
const item = {
  title: "Jinguji gold shrug",
  id: "jacket",
  slot: "outerTorso",
  style: "genericChic",
  archetype: "outer-jacket",
};
function setup() {
  const actor = {
    id: "vi",
    type: "character",
    isOwner: true,
    system: { wealth: { value: 180, transactions: [] } },
    changes: [],
    inventory: [],
    async update(patch) {
      this.changes.push(patch);
      return this;
    },
  };
  const api = {
    getWardrobeItemById: (id) => (id === item.id ? item : null),
    getWardrobeItemPrice: () => 100,
    readActorWardrobeState: () => ({
      slots: { special: "old" },
      tints: { outerTorso: "#ff0033" },
      unlockedIds: ["old"],
    }),
    getActorUnlockedWardrobeIds: () => new Set(actor.inventory),
    async addWardrobeItemToInventory(sheet, id) {
      assert.equal(sheet.actor, actor);
      actor.inventory.push(id);
      return {
        async delete() {
          actor.inventory.pop();
          return this;
        },
      };
    },
    ledgerChange: (a, k, delta, reason) => ({ total: a.system[k].value + delta, reason }),
  };
  const ctx = { pin, user: { id: "player" }, customer: actor };
  return {
    ctx,
    actor,
    api,
    opts: { api, actor, lookup: () => ctx, shopId: pin.id, itemId: item.id, price: 100, wear: true },
  };
}
test("every storefront is a real starter and can be found in both languages", () => {
  const visible = NIGHT_CITY_LOCATIONS.map((p) => ({
    id: p.id,
    name: p.name.ru,
    district: p.district.ru,
    notes: p.notes.ru,
    authorId: "system",
  }));
  for (const word of ["Одежда", "clothing"])
    assert.deepEqual(
      new Set(visible.filter((p) => matchesPlace(p, word)).map((p) => p.id)),
      new Set(shops.keys()),
    );
  assert.ok(boutiqueAt(pin));
  assert.equal(boutiqueAt({ ...pin, authorId: "player" }), undefined);
  assert.equal(boutiqueAt({ ...pin, id: "nc-herold-arms" }), undefined);
});
test("brand, affiliation and product type determine one store per item", () => {
  const catalog = [
    item,
    ...[
      "Arasaka formal shirt",
      "SAMURAI boots",
      "Tyger Claws cap",
      "Aldecaldos jacket",
      "BARGHEST armor",
      "Valentinos pants",
      "Sport sneakers",
      "Industrial work boots",
      "Everyday cap",
    ].map((title) => ({ ...item, title })),
  ];
  assert.equal(new Set(catalog.map(collectionOf)).size, 10);
  assert.equal([...shops.keys()].flatMap((id) => stockFor(id, catalog)).length, 10);
  assert.deepEqual(stockFor(pin.id, catalog), [item]);
});
test("trying on a piece is non-destructive", () => {
  const state = setup().api.readActorWardrobeState();
  const preview = previewState(state, item);
  assert.equal(preview.slots.outerTorso, item.id);
  assert.equal(preview.slots.special, "__NONE__");
  assert.equal(state.slots.special, "old");
  assert.ok(state.tints.outerTorso);
});
test("wallet and unlock are committed together, duplicate clicks never double-charge", async () => {
  const { actor, opts } = setup();
  assert.deepEqual(await Promise.all([purchase(opts), purchase(opts)]), ["success", "busy"]);
  assert.equal(await purchase(opts), "owned");
  assert.deepEqual(actor.inventory, ["jacket"]);
  assert.equal(actor.changes.length, 1);
  const patch = actor.changes[0];
  assert.equal(patch.total, 80);
  assert.deepEqual(patch["flags.cyberpunk-red-core.wardrobe2077.unlockedIds"], ["old", "jacket"]);
  assert.equal(patch["flags.cyberpunk-red-core.wardrobe2077.slots.outerTorso"], "jacket");
  assert.match(patch.reason, /Jinguji/);
});
test("shop without wearing preserves the existing outfit and tints", async () => {
  const { actor, opts } = setup();
  assert.equal(await purchase({ ...opts, wear: false }), "success");
  assert.equal(
    Object.keys(actor.changes[0]).some((k) => /slots|tints/.test(k)),
    false,
  );
});
test("no write for stale prices, wrong shop, denied access, hidden pin, missing money", async () => {
  const { actor, opts, ctx } = setup();
  assert.ok(!canShop({ ...actor, type: "mook" }, ctx.user));
  for (const fields of [{ price: 0 }, { shopId: "nc-avante-corp" }, { itemId: "missing" }])
    assert.equal(await purchase({ ...opts, ...fields }), "stale");
  ctx.pin = null;
  assert.equal(await purchase(opts), "stale");
  ctx.pin = pin;
  actor.isOwner = false;
  assert.equal(await purchase(opts), "stale");
  actor.isOwner = true;
  actor.system.wealth.value = 99;
  assert.equal(await purchase(opts), "short");
  assert.deepEqual([actor.inventory, actor.changes], [[], []]);
});
test("a balance change during item creation cancels and rolls back only this item", async () => {
  const { actor, api, opts } = setup();
  const create = api.addWardrobeItemToInventory;
  api.addWardrobeItemToInventory = async (...args) => {
    actor.system.wealth.value = 5;
    return create(...args);
  };
  assert.equal(await purchase(opts), "short");
  assert.deepEqual([actor.inventory, actor.changes], [[], []]);
});
test("an interrupted document update rolls back the item and releases the lock", async (t) => {
  const { actor, opts } = setup();
  t.mock.method(console, "error", () => {});
  const update = actor.update;
  actor.update = async () => {
    throw Error("cancelled");
  };
  assert.equal(await purchase(opts), "purchaseFailed");
  assert.deepEqual(actor.inventory, []);
  actor.update = update;
  assert.equal(await purchase(opts), "success");
});

test("Russian garment labels preserve brand selection, shop and signature ordering", () => {
  const localized = { ...item, title: "Накидка «Дзингудзи»", catalogTitle: item.title };
  const ordinary = { ...item, title: "Платье", catalogTitle: "Dress", archetype: "outer-dress" };
  assert.equal(collectionOf(localized), pin.id);
  assert.deepEqual(stockFor(pin.id, [ordinary, localized]), [localized, ordinary]);
  for (const [id, shop] of shops) {
    const name = brandName(shop, "ru");
    assert.doesNotMatch(name, /[a-z]/i);
    assert.equal(brandName(shop, "en"), shop[0]);
    assert.ok(matchesPlace({ ...pin, id }, name));
  }
});
