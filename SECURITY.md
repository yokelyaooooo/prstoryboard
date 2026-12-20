# Security Policy

## Local-Only Guarantee

`prstoryboard` performs 100% local static analysis. It makes no network calls, collects no telemetry, and stores no credentials.

## Reporting a Vulnerability

If you discover a security issue — for example:

- Cross-site scripting (XSS) in generated HTML or SVG reports
- Command injection via git range arguments or filenames
- Unexpected file reads or writes outside requested paths

Please avoid opening a public issue with exploit details. Instead, contact the maintainer directly at `2521800398@qq.com` with reproduction steps, or use GitHub Private Vulnerability Reporting on the repository.

We aim to acknowledge reports within 72 hours and ship a patched release as quickly as possible.

## Supported Versions

| Version | Supported |
| --- | --- |
| `0.1.x` | Yes |
