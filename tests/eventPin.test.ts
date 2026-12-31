import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventPin } from '../src/lib/eventPin.ts'

const pin = (name: string, category = 'Other', description = '') =>
  eventPin({ name, category, description })

test('event pin illustrations recognize specific offerings from several guide years', () => {
  assert.equal(pin('Pizza Disco Party!', 'Food'), 'pizza')
  assert.equal(pin('Pizza Party and Elixir Bar', 'Music/Party'), 'pizza')
  assert.equal(pin('Gelato!', 'Food & Drink'), 'iceCream')
  assert.equal(pin('Cold Fission Ice Cream', 'Food'), 'iceCream')
  assert.equal(pin('Coffee with Friends', 'Beverages'), 'coffee')
  assert.equal(
    pin('Second Wind Pirate Café', 'Beverages', 'Hot coffee to keep you up all night!'),
    'coffee',
  )
  assert.equal(pin('Espresso Martini Party', 'Beverages'), 'cocktail')
  assert.equal(pin('Bicycle Repair Clinic/DIY Workshop', 'Class/Workshop'), 'bike')
  assert.equal(pin('Pink Heart Water Bar and Lounge', 'Other', 'Relax and rehydrate'), 'water')
  assert.equal(pin('Movie Screening: Open Mic Odyssey'), 'film')
  assert.equal(pin('Jazz Jam Session 2', 'Music/Party'), 'music')
  assert.equal(pin('Live Band', 'Performance'), 'music')
})
test('unrelated words, venues and ambiguous activities retain calendar pins', () => {
  assert.equal(pin('Pizza Box Sculpture Workshop', 'Arts & Crafts'), 'calendar')
  assert.equal(pin('Jazz Theory Workshop', 'Music/Party'), 'calendar')
  assert.equal(pin('Bicycle tour with live commentary'), 'calendar')
  assert.equal(pin('Film maker meet & greet'), 'calendar')
  assert.equal(pin('BRC Film Festival Red Carpet Gala', 'Music/Party'), 'calendar')
  assert.equal(pin('Costume Party', 'Gathering/Party', 'Meet by the pizza and coffee camp'), 'calendar')
  assert.equal(pin('Snack bar', 'Beverages'), 'calendar')
  assert.equal(pin('Caturday at the Catboy Café', 'Beverages', 'Green tea refreshers'), 'calendar')
  assert.equal(pin('Water bar art installation'), 'calendar')
  assert.equal(pin('Epic Cinematic Ecstatic Asia Dance', 'Music/Party'), 'calendar')
})
