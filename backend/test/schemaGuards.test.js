const test = require('node:test')
const assert = require('node:assert/strict')

const Appeal = require('../Models/Appeal')
const Entry = require('../Models/Entry')
const IdempotencyRecord = require('../Models/IdempotencyRecord')
const Invoice = require('../Models/Invoice')
const Payment = require('../Models/Payment')
const RefundInstallment = require('../Models/RefundInstallment')

function isUniquePath(model, path) {
  return model.schema.path(path)?.options.unique === true
}

test('database uniqueness guards protect duplicate financial operations', () => {
  assert.equal(isUniquePath(Payment, 'referenceNormalized'), true)
  assert.equal(isUniquePath(RefundInstallment, 'transactionNormalized'), true)
  assert.equal(isUniquePath(Invoice, 'entryId'), true)
})

test('database uniqueness guards protect one appeal and one idempotency scope', () => {
  assert.equal(isUniquePath(Appeal, 'entryId'), true)
  assert.equal(isUniquePath(Entry, 'sequence'), true)
  assert.equal(isUniquePath(IdempotencyRecord, 'scope'), true)
})
