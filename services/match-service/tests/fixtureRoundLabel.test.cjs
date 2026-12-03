const test = require("node:test");
const assert = require("node:assert/strict");
const { officialFixtureRoundLabel } = require("../dist/fixtureRoundLabel");

test("official fixture labels preserve group round and leg", () => {
  assert.equal(officialFixtureRoundLabel({
    stage: "GROUP",
    roundNumber: 2,
    groupName: "Bảng A",
    leg: 2,
  }), "Bảng A · Vòng 2 · Lượt 2");
});

test("official knockout labels follow the published bracket depth", () => {
  const label = (roundNumber, slotType) => officialFixtureRoundLabel({
    stage: "KNOCKOUT",
    roundNumber,
    slotType,
    knockoutRoundCount: 3,
  });
  assert.equal(label(1), "Tứ kết");
  assert.equal(label(2), "Bán kết");
  assert.equal(label(3), "Chung kết");
  assert.equal(label(3, "THIRD_PLACE"), "Tranh hạng ba");
});
