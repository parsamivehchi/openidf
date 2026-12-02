# Security

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting: open the Security tab of this repository and choose "Report a vulnerability". Do not open a public issue for a security problem.

Include what you found, how to reproduce it, and what you think the impact is. You will get a reply as soon as a maintainer can read it. This is a small volunteer project, so please be patient.

## What counts

- Anything that stores or leaks visitor data. The app is built to store nothing except the theme choice, in the visitor's browser.
- A page that builds a request from unchecked input (station ids are checked against a strict pattern before they reach a URL).
- Cross-site scripting.

## What does not

A wrong or missing value is a data problem: open an issue with the source's own page for the same station. Values are not design values.

## Secrets

The app needs no API keys. Never commit a token, even a test one.
