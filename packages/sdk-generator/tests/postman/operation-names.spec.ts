/**
 * Operation names of a contract inferred from a Postman collection. A request
 * name that reads as a title becomes the `operationId`
 * (`List Invoices` → `listInvoices`), so generated SDK methods and MCP tools
 * are not named from the method, the path and a hash. Names shared by two
 * requests, URLs, variables and names with letters outside ASCII are left
 * without an `operationId`, which keeps the hashed fallback for them. An
 * operation merged from requests with different names is named from its
 * method and path; `merged-requests.spec.ts` covers that end to end.
 */
import { expect, it } from '@effect/vitest'
import { importPostmanDocument } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-input'
import {
  postmanOperationName,
  postmanPathOperationName,
} from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-operation-names'
import { record } from '../../src/generator/artifact-workflows/core'

/**
 * Build a one-request collection item.
 * @param name - Request name shown in Postman.
 * @param method - HTTP method.
 * @param path - Path after the host.
 * @returns The item object.
 */
const item = (name: string, method: string, path: string) => ({
  name,
  request: { method, url: { raw: `https://api.example.com${path}` } },
})

/**
 * Import a collection of the given items and read one operation's identifier.
 * @param items - Collection items.
 * @returns A lookup from `"<method> <path>"` to the `operationId`, if any.
 */
const operationIds = (items: readonly ReturnType<typeof item>[]) => {
  const { document } = importPostmanDocument({
    info: {
      name: 'Names',
      schema:
        'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: [...items],
  })
  return (method: string, path: string) =>
    record(record(record(document.paths)[path])[method]).operationId
}

it('turns a request title into a camelCase identifier', () => {
  expect(postmanOperationName('List Invoices')).toBe('listInvoices')
  expect(postmanOperationName('Get 3D Secure availability')).toBe(
    'get3DSecureAvailability',
  )
  expect(postmanOperationName('Create payment (debit / preauth)')).toBe(
    'createPaymentDebitPreauth',
  )
})

it('keeps the capital after a one-letter word', () => {
  expect(postmanOperationName('Void a transaction')).toBe('voidATransaction')
  expect(postmanOperationName('Prepare a checkout')).toBe('prepareACheckout')
})

it('derives a name from method and path', () => {
  expect(postmanPathOperationName('POST', '/payment/request')).toBe(
    'postPaymentRequest',
  )
  expect(postmanPathOperationName('get', '/payments/{id}/refund')).toBe(
    'getPaymentsByIdRefund',
  )
  expect(
    postmanPathOperationName('get', `/${'segment/'.repeat(12)}`),
  ).toBeUndefined()
})

it('rejects names that are not titles', () => {
  expect(postmanOperationName('{{baseUrl}}/invoices')).toBeUndefined()
  expect(postmanOperationName('https://api.example.com/x')).toBeUndefined()
  expect(postmanOperationName('/invoices')).toBeUndefined()
  expect(postmanOperationName('إنشاء فاتورة')).toBeUndefined()
  expect(postmanOperationName('Créer une facture')).toBeUndefined()
  expect(postmanOperationName('3 things')).toBeUndefined()
  expect(postmanOperationName('word '.repeat(20))).toBeUndefined()
})

it('names operations from unique request names', () => {
  const id = operationIds([
    item('List Invoices', 'GET', '/invoices'),
    item('Create Invoice', 'POST', '/invoices'),
  ])
  expect(id('get', '/invoices')).toBe('listInvoices')
  expect(id('post', '/invoices')).toBe('createInvoice')
})

it('leaves every operation of a shared name without an identifier', () => {
  const id = operationIds([
    item('Fetch', 'GET', '/a'),
    item('fetch', 'GET', '/b'),
    item('Remove', 'DELETE', '/a'),
  ])
  expect(id('get', '/a')).toBeUndefined()
  expect(id('get', '/b')).toBeUndefined()
  expect(id('delete', '/a')).toBe('remove')
})
