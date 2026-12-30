---
title: Static build
description: Run Konyha in the browser with no server.
---

The static build is the whole app in a folder of files. It runs in the browser and keeps its data in that browser. The [demo](https://balzss.github.io/konyha/demo/) is this build.

## Build and host it

```sh
git clone https://github.com/balzss/konyha.git
cd konyha
npm ci
npm run build:client
```

The site lands in `dist-client/`. Copy that folder to any static host: GitHub Pages, Netlify, an S3 bucket, or a plain web server. It works from the root of a domain or from a subpath, and a refresh on any page still works.

A fresh build opens empty. `npm run build:demo` builds the same app with one sample recipe on the first visit.

## What differs from the server versions

- No sign-in, users, contributions or share links. Sharing offers text and an image only.
- One "ready" status instead of public and private ones. A recipe is stored as private, so an export imports into a server instance as private.
- The data lives in one browser, with no sync. The app asks the browser to keep it, but a browser may still clear storage.
- Only one tab writes at a time. A second tab shows a notice and a Try again button.

## Back up your data

Settings shows when you last exported. Export now and then, and keep the file. You can import it into another browser, or into a Docker or Cloudflare install.

## Install as an app

The build is a PWA. Your browser offers to install it, and it then opens in its own window.
