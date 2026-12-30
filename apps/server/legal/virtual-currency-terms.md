**DRAFT FOR COUNSEL REVIEW. Not in effect until published by the operator. Texas law.**

# Nexus Forge Gaming Virtual Currency Terms

**Draft pending attorney review. This document is not final and is not legal advice.**

**Version 1.0 (draft)**

**Last Updated:** December 29, 2026

**Effective Date:** [Effective Date]

**Operator:** TRH Development, a sole proprietorship owned and operated by Hank [Full Legal Name]. TRH Development is not a separate legal entity, so Hank [Full Legal Name] is personally responsible for its obligations under these Virtual Currency Terms.

**This document must not be published until the decisions in Sections 8 and 9 are made.**

These Virtual Currency Terms (the "Currency Terms") explain how Nexus Forge Coins and related features work. Read them with the Terms of Service. Terms not defined here have the meanings in the Terms of Service.

**In short:** Coins have no cash value. They cannot be bought with money, cashed out or redeemed for anything of value. We may change or remove Coins and related features. The Services are in open beta, and balances may be reset.

---

## 1. Definitions

- **"Coins"** means Nexus Forge Coins, the in-app virtual currency.
- **"Balance"** means the Coins, Cosmetic Items, Mining Rigs and Internal Asset units on your account.
- **"Cosmetic Item"** means an item for your avatar, or an emote, from the shop.
- **"Mining Rig"** means an in-app item that produces Coins over time (Section 6).
- **"Hourly Jackpot"** means the round described in Section 8. A **"Round"** is one run of it, and the **"Pot"** is the Coins it is played for.
- **"Internal Asset"** means an in-app unit named NF_BTC, NF_ETH or FORGE (Section 9).
- **"Peer Transfer"** means sending Coins to another user.

## 2. What Coins are

2.1 Coins exist only as entries in the Services.

2.2 Coins have no cash value. They are not money, legal tender, currency, a payment instrument or a deposit. We do not hold them for you.

2.3 Coins cannot be bought with money.

2.4 Coins cannot be cashed out or redeemed for money or anything of value, or moved to any account outside the Services.

2.5 You may use Coins only inside the Services, as these terms allow. Holding Coins earns no interest.

## 3. How Coins are earned

3.1 The amounts at the date of this draft are:

| Source | Amount |
|---|---|
| Welcome bonus | 3,000 Coins, once |
| Daily reward | 750 Coins plus 75 for each day of your streak, up to 30 days (825 on day 1, at most 3,000 a day). Claim once per day (UTC). Missing a day resets the streak. |
| Achievements | 300 Coins for each achievement unlocked |
| Mining Rigs | As Section 6 describes |
| Hourly Jackpot | The payout of a Round you win (Section 8) |
| Peer Transfers | Coins another user sends you |

3.2 We may change, limit or stop any way of earning Coins at any time. The amounts shown in the app apply.

## 4. How Coins are spent

4.1 Coins are spent on Cosmetic Items, Mining Rigs and jackpot tickets, or sent to other users.

4.2 The price is shown before you confirm. A purchase with Coins is final, except where we made an error.

## 5. Peer Transfers

5.1 You may send from 10 to 50,000 Coins at a time, and no more than 100,000 Coins in a day (UTC). Your account must be at least one day old.

5.2 No fee is charged. A confirmed transfer is final, except where Section 10.5 applies. Check the username before you send.

5.3 Coins sent cannot be exchanged for money. Sending Coins in return for money or anything of value is forbidden.

5.4 [OWNER DECISION: whether Peer Transfers stay enabled. Transfers combined with the Hourly Jackpot affect the legal risk in Section 8.]

## 6. Mining Rigs

6.1 A Mining Rig is a game feature. It has no real-money value, does not mine cryptocurrency and is not connected to any blockchain or exchange.

6.2 Current rigs:

| Rig | Price in Coins | About how many Coins it produces per hour |
|---|---|---|
| Basic | 5,000 | 8.5 |
| Standard | 15,000 | 22.5 |
| Advanced | 50,000 | 71 |
| Elite | 150,000 | 245 |

6.3 Coins build up over time and are added to your Balance when you collect ("harvest") them. A paused rig produces nothing.

6.4 If you remove a rig, you receive what it has produced and half its purchase price, in Coins.

6.5 We may change prices, rates or withdraw the feature. [Owner to confirm: what happens to rigs if the feature is withdrawn.]

## 7. Cosmetic Items

7.1 A Cosmetic Item is licensed to you for use inside the Services. It is not property and is not refundable in cash. It cannot be sold or transferred.

7.2 We may withdraw an item from the shop. [Owner to confirm: whether items already owned stay usable.]

## 8. Hourly Jackpot

> **[OWNER DECISION (with counsel), BLOCKING: the hourly jackpot may be an illegal prize game under Texas gambling or lottery law (Tex. Penal Code ch. 47; Tex. Const. art. III, § 47). The risk depends on whether Coins have value. "No purchase and no cash-out" does not settle it. Options include removing the jackpot, adding a free entry route, or restructuring it. See docs/legal/texas/README.md, legal risk 1.]**

8.1 Each Round lasts one hour.

8.2 A ticket costs 50 Coins. You may hold up to 100 tickets in a Round.

8.3 The Pot is a starting amount of 1,000 Coins plus the Coins spent on tickets.

8.4 One winning ticket is drawn. Its holder receives the Pot less 5%. The 5% is not paid to anyone and leaves circulation.

8.5 If fewer than two different players hold tickets when the Round closes, no one wins and each ticket's cost is returned in Coins. Otherwise ticket Coins are not refunded.

8.6 **Checking the draw.** When a Round opens, the Services fix a secret random value (the "seed") and publish its fingerprint (SHA-256 hash). After the Round closes, the seed is revealed. The winning ticket number is calculated from the seed and the Round's ID (HMAC-SHA256, divided by the number of tickets, using the remainder). The app lets you check the hash and the result.

8.7 Tickets cannot be transferred. Participation is subject to the Acceptable Use Policy, including its rules on bots and multiple accounts. [OWNER DECISION: any other eligibility conditions.]

## 9. Internal Assets

> **[OWNER DECISION (with counsel), BLOCKING: the Internal Assets have prices the Services make up, and names that resemble real cryptocurrencies. Presenting them like market assets could be deceptive under the Texas Deceptive Trade Practices Act, and other laws may apply if they can ever be given value or bought. The README recommends disabling the swap, or renaming the assets and removing market-style prices, until counsel has reviewed it. See docs/legal/texas/README.md, legal risk 2.]**

9.1 Internal Assets are NF_BTC, NF_ETH and FORGE. They exist only inside the Services. They are not cryptocurrency or investments.

9.2 Their prices are generated by the Services: a fixed starting figure with small random changes. They do not come from any exchange or market.

9.3 They cannot be withdrawn, transferred outside the Services or exchanged for money or anything of value.

9.4 The server has a feature to swap one Internal Asset for another, with a 0.5% fee. Coins cannot be swapped. [VERIFY: whether any user can reach the swap or hold Internal Assets; no swap screen was found in the web app.]

9.5 We promise no return or value. We may rename, remove or stop any Internal Asset or the swap feature.

## 10. Changes, removal and violations

10.1 We may change, limit or remove Coins and any related feature at any time. We will try to tell you about significant changes in advance.

10.2 A Balance removed under this Section has no cash value and is not refunded.

10.3 We may remove Coins, items or other Balances from an account that breaks the Terms of Service, the Acceptable Use Policy or these terms, including through exploits, bugs, automation, multiple accounts, fraud or trading for money.

10.4 We may hold back a Balance or restrict an account while we investigate. [VERIFY: the app has no separate "freeze" function for Coins.]

10.5 If an error credits or debits Coins wrongly, we may correct the Balance.

## 11. Inactive accounts

[OWNER DECISION (with counsel): how Balances are treated on inactive accounts, and whether Texas unclaimed property law (Tex. Prop. Code ch. 72) applies. [VERIFY]]

## 12. Taxes

[Owner to confirm with a tax advisor whether sales or use tax applies to any feature in these terms.] You are responsible for any tax on your own activity.

## 13. Refunds

Balances are not refundable in cash. The Refund Policy covers Core+ subscriptions.

## 14. Reports, appeals and contact

14.1 Report a Coin problem through a support ticket ("Coins & purchases") at https://nfgcord.com/support, or email [Support Email Address].

14.2 You may appeal action against your Balance under the Appeals Policy.

14.3 On a matter specific to Coins, these terms control over the Terms of Service.

14.4 You may also contact the Consumer Protection Division of the Office of the Texas Attorney General.

## 15. Your account

15.1 Balances belong to your account. Only Coins can move between accounts, by Peer Transfer.

15.2 Keep your account secure (Section 2.2 of the Terms of Service). Tell us if a Balance changed without your permission.

15.3 Balances end when your account ends and are not paid out. Send any Peer Transfers, within these rules, before you ask for deletion.

15.4 We are not liable for Balances lost because someone else used your account, except where the law requires.

## 16. Records

16.1 The Services record each Coin entry with its reason, and the Download my data option includes your Coins and transactions.

16.2 Figures shown in the app apply to your Balance, except where Section 10.5 applies.

16.3 We keep Balance records while your account exists, as the Privacy Policy describes.

## 17. Fair use

You must not use bots, scripts, exploits or multiple accounts to earn Coins, get around limits or affect a jackpot draw, and must not coordinate with others to do so. Section 10.3 and the Acceptable Use Policy apply.

## 18. Changes to these terms

We may change these terms. We will post the new version and, where practical, tell you before a material change. If you do not accept it, stop using the affected features.

## 19. Eligibility

These features are only for users aged 18 or older.

## 20. Contact

- **Operator:** TRH Development, a sole proprietorship owned and operated by Hank [Full Legal Name]
- **Support:** the Support page at https://nfgcord.com/support, or [Support Email Address]
- **Postal address:** [Business Mailing Address]
