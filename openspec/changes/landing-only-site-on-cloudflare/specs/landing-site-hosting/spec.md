# Spec Delta

## Purpose

Defines how the Specemit product site is built and served: a static CLI landing page on Cloudflare at www.specemit.dev, with no server runtime.

## ADDED Requirements

### Requirement: The site is a single static landing page

The product site SHALL consist of the CLI landing page at `/` plus its static assets (images, video, icons, manifest, Open Graph image). It MUST NOT expose any other page, API route, RPC endpoint or MCP endpoint.

#### Scenario: Only the landing page is built

- **WHEN** the site is built for production
- **THEN** the output is static HTML, CSS, JavaScript and media files with a page for `/`
- **AND** the output contains no server functions or API handlers

#### Scenario: Removed paths are not served

- **WHEN** a client requests a former hosted path such as `/projects/abc`, `/api/v1/docs`, `/rpc`, `/mcp/abc`, `/docs/sdk-generator` or `/llms.txt`
- **THEN** the site responds with its not-found page and status 404

### Requirement: The site needs no runtime configuration or secrets

Building and serving the site MUST NOT require storage credentials, feature flags, API keys or any server-side environment variable. Public build-time values (guide URL, analytics project ID, site URL) MAY be supplied and SHALL have safe defaults when absent.

#### Scenario: Build with an empty environment

- **WHEN** the site is built with no environment variables beyond the toolchain defaults
- **THEN** the build succeeds and the landing page renders its CLI content

### Requirement: The site is served from Cloudflare at www.specemit.dev

The production site SHALL be served by Cloudflare at `https://www.specemit.dev` over HTTPS with a valid certificate, and SHALL NOT depend on any Railway service.

#### Scenario: Production domain serves the landing page

- **WHEN** a browser requests `https://www.specemit.dev/`
- **THEN** the response comes from Cloudflare with status 200 and the CLI landing page

#### Scenario: Railway is not involved

- **WHEN** DNS for `www.specemit.dev` is resolved after cut-over
- **THEN** it does not resolve to a Railway hostname
- **AND** the Railway project that hosted the site has no services
