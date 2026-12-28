---
'specemit': minor
---

Name operations of a Postman collection from their request names. A request called "List Invoices" now generates the SDK method and MCP tool `listInvoices` instead of a name built from the method, the path and a hash (`getInvoicesDadc6E06C180`). Names shared by two requests, URLs, variables and names with letters outside ASCII keep the previous hashed name. SDK methods and MCP tools generated from a Postman collection are renamed by this change.
