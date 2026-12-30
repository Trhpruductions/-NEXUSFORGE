**DRAFT FOR COUNSEL REVIEW. Not in effect until published by the operator. Texas law.**

# Nexus Forge Gaming Cookie Policy

**Draft pending attorney review. This document is not final and is not legal advice.**

**Version 1.0 (draft)**

**Last Updated:** December 29, 2026

**Effective Date:** [Effective Date]

**Operator:** TRH Development, a sole proprietorship owned and operated by Hank [Full Legal Name]

This Cookie Policy explains the cookies and browser storage that Nexus Forge Gaming uses, and the optional analytics on the website. Please read it with our [Privacy Policy](/legal/privacy), which explains how we use the personal data involved.

The **"Services"** are the website at https://nfgcord.com, the web app at https://nfgcord.com/app, the Windows desktop app (which opens the same website in its own window), and the features that run on them. There are no Nexus Forge Gaming apps for macOS, Android or iOS. **The Services are in open beta.**

## 1. Cookies and browser storage

A cookie is a small piece of data that a website stores in your browser. The browser sends it back to the website with later requests. Browser storage (local storage and session storage) is similar, but the page reads it in your browser. It is not sent to our servers automatically.

## 2. Our approach

We use three kinds of items:

- **Essential.** Needed to sign you in, protect your account and record your age confirmation. You cannot switch these off and still use the Services.
- **Settings.** Browser storage that remembers choices you make, such as your theme or layout.
- **Optional.** Analytics and embedded video players. These are used only as Sections 6 and 7 describe.

The Services contain no advertising, and no third-party advertising or tracking SDKs.

## 3. The cookie banner

On your first visit, a cookie banner offers **"Accept all"**, **"Reject non-essential"** and **"Customize"**. You can change your choice at any time from **"Cookie settings"** in the site footer. We remember your choice in your browser for 12 months. We ask again after that, or when this policy changes.

[VERIFY before publishing: the cookie banner is live and Cloudflare's automatic analytics injection is switched off, so analytics runs only after consent.]

## 4. Cookies we set

| Name | What it does | Lifetime | Settings |
|---|---|---|---|
| nf_refresh | Keeps you signed in. It holds a sign-in token that page scripts cannot read. | 30 days, renewed while you use the Services, or until you sign out | HTTP-only, Secure on the live site, SameSite=Lax, path / |
| nf_csrf | Protects your account against requests that other websites try to make in your name. The page sends the same value back in a request header, and the server refuses changes where the two do not match. | Same as nf_refresh | Readable by page scripts, Secure on the live site, SameSite=Lax, path / |
| __Host-nexusforge_age18 (nexusforge_age18 on non-secure or local connections) | Records that you confirmed you are 18 or older, so you are not asked on every visit. It is a signed value holding the time you confirmed and a short hash of your browser's user-agent text. It does not contain your date of birth. | Five years | HTTP-only, Secure on the live site, SameSite=Strict, path / |

nf_refresh and nf_csrf are set when you sign in and renewed as your sign-in is renewed. Signing out removes both. The age cookie is set when you confirm your age at the age gate, and is removed if you choose to leave the age gate.

[VERIFY before publishing: whether Cloudflare sets any cookie of its own on nfgcord.com (for example a bot-protection cookie). If so, list it here.]

## 5. Browser storage we use

"Local storage" items stay until they are removed. "Session storage" items are removed when the browser session ends. Some key names include an older product name. In the table, `<user ID>` means your account's ID, so there is one saved entry for each account used on the browser.

| Key | Where | What it does |
|---|---|---|
| nexusforge-auth-session | Local storage if you chose to stay signed in, otherwise session storage | Your sign-in state: a short-lived access token, the value that matches nf_csrf, and the account details the app needs to show. |
| nexusforge-auth-persist-mode | Local storage | Remembers which of the two places holds your sign-in state. |
| vexora-workspace | Local storage | Remembers the Forge you last selected and the channel you last opened in each Forge. |
| vx-collapsed-categories | Local storage | Remembers which channel categories you collapsed. |
| nf-layout | Local storage | Your layout choices, such as panel widths. |
| nf-appearance:device | Local storage | Theme, animation and accessibility choices for this browser. |
| nf-appearance:`<user ID>` | Local storage | The appearance choices for one account. |
| nf-media-prefs:`<user ID>` | Local storage | Your microphone, camera and speaker choices and call settings. |
| nf-peer-volumes | Local storage | The volume you set for other people in calls. It is keyed by their account IDs. |
| nf-eggs:`<user ID>` | Local storage | Which hidden extras ("easter eggs") you have found. |
| nf-get-started-dismissed | Local storage | Remembers that you closed the "Get started" panel. |
| nf-consent | Local storage | Your cookie choice: whether analytics is allowed, the policy version you answered, and when you chose. It is kept for 12 months. |
| vx-suspension | Session storage | Details of an account suspension or ban, so the notice still shows after a reload. |
| nf-stale-build-reload | Session storage | A short marker, removed after 60 seconds, that stops the app reloading again and again after an update. |

The web app also registers a small background script (a service worker) to show push notifications. If you turn push notifications on, your browser keeps the push subscription.

## 6. Analytics (optional)

We use **Cloudflare Web Analytics**, a page-view counter from Cloudflare that does not use cookies. It runs only if you choose "Accept all" or turn on Analytics in the banner. It receives the page address, referrer, browser type and page-load performance. Your IP address reaches Cloudflare with every request to the website, because all traffic passes through Cloudflare's network, whatever you choose.

## 7. Third-party services

The app's fonts are served from our own website.

- **Video players.** Clip links from YouTube, Twitch, Kick and Streamable can be played inside messages and posts. A player loads only after you press play. Those sites then receive your IP address and browser details, and may set their own cookies.
- **Stripe** runs the checkout and billing pages for Core+. Those pages belong to Stripe and follow Stripe's cookie policy. During the open beta, Stripe runs in test mode.
- **Discord** is used only if you choose to link a Discord account. Discord's cookies and policy apply on Discord's own websites.

Link previews are built by our server, so building a preview does not set cookies in your browser.

## 8. The desktop app

The Windows desktop app has no telemetry, analytics of its own or crash uploads. It opens the website in its own window, so the items above also apply there. It keeps them, and its own files (window position, preferences, update state, a diagnostics log and downloaded installers), in its data folder under your Windows user profile. Uninstalling the app does not remove that folder. You can delete it yourself after uninstalling.

[VERIFY before publishing: whether the cookie banner and analytics consent behave the same inside the desktop app.]

## 9. How to control cookies and storage

Use "Cookie settings" for the optional items. You can also view, block and delete cookies and site data in your browser's privacy or site settings, including all site data for nfgcord.com. Deleting these items signs you out, resets saved choices and means you will be asked to confirm your age again.

## 10. What happens if you block them

- **nf_refresh:** you will be signed out when your current sign-in expires, and the app cannot keep you signed in.
- **nf_csrf:** the Services refuse requests that change your data, such as sending a message or saving your profile.
- **The age cookie:** signed-out pages will ask you to confirm your age again each time.
- **Browser storage:** saved choices are lost, and parts of the app may not work properly.

Rejecting the optional items does not limit your use of the Services. Video players still load only if you press play.

## 11. Changes to this policy

We will update this policy when we add, remove or change a cookie, a type of storage or an analytics tool, and will change the date above. If a change is material, we will tell you in the Services.

## 12. Contact us

- **Operator:** TRH Development, a sole proprietorship owned and operated by Hank [Full Legal Name]
- **Privacy questions and requests:** [Privacy Contact Email]
- **Support:** the Support page at https://nfgcord.com/support, or [Support Email Address]
- **Postal address:** [Business Mailing Address]

Never send us your password or sign-in codes.
